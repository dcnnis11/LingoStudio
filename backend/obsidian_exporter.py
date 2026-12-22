from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.curriculum_loader import get_store
from backend.database import (
    CustomVocabEntry,
    FsrsCard,
    LessonNote,
    LessonProgress,
    VokabelheftEntry,
)
from backend.fsrs import mastery_label_de
from backend.language_adapter import get_adapter
from backend.models import Lesson, Merkkasten, VocabItem

logger = logging.getLogger(__name__)

_USER_NOTES_START = "<!-- USER_NOTES_START -->"
_USER_NOTES_END = "<!-- USER_NOTES_END -->"
_CUSTOM_VOCAB_START = "<!-- CUSTOM_VOCAB_START -->"
_CUSTOM_VOCAB_END = "<!-- CUSTOM_VOCAB_END -->"

_CALLOUT_MAP = {
    "merksatz": ("note", "Merksatz"),
    "achtung": ("warning", "Achtung: Betonung & Falle"),
    "eselsbruecke": ("tip", "Eselsbrücke"),
    "kultur": ("info", "Kultur & Geschichte"),
}


def _slugify(text: str) -> str:
    replacements = {
        "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss",
        "Ä": "Ae", "Ö": "Oe", "Ü": "Ue",
        "&": "und", "/": "-",
    }
    s = text
    for k, v in replacements.items():
        s = s.replace(k, v)
    s = re.sub(r"[^A-Za-z0-9_-]+", "_", s)
    s = re.sub(r"_+", "_", s).strip("_")
    return s[:48] or "eintrag"


def _esc_cell(text: str | None) -> str:
    if not text:
        return "—"
    return str(text).replace("|", "\\|").replace("\n", " ").strip()


def _format_merkkasten(mk: Merkkasten) -> str:
    ctype, default_title = _CALLOUT_MAP.get(mk.kind, ("note", "Hinweis"))
    title = mk.title_de or default_title
    lines = mk.body_md.strip().splitlines()
    quoted = "\n".join(f"> {line}" if line.strip() else ">" for line in lines)
    return f"> [!{ctype}] {title}\n{quoted}"


def _format_grammar_meta(v: VocabItem) -> str:
    g = v.grammar
    parts: list[str] = []
    if v.pos == "noun":
        if g.gender:
            parts.append(f"{g.gender}.")
        if g.genitive_sg:
            parts.append(f"Gen. {g.genitive_sg}")
        if g.nominative_pl:
            parts.append(f"Pl. {g.nominative_pl}")
        if g.animate:
            parts.append("belebt")
    elif v.pos == "verb":
        if g.aspect:
            parts.append(f"{g.aspect}.")
        if g.aspect_pair:
            parts.append(f"Paar: {g.aspect_pair}")
        if g.conjugation:
            parts.append(f"Konj. {g.conjugation}")
        if g.form_1sg:
            parts.append(f"1.Sg. {g.form_1sg}")
        if g.form_3pl:
            parts.append(f"3.Pl. {g.form_3pl}")
        if g.case_government:
            parts.append(f"Rektion: {g.case_government}")
    else:
        if g.cases:
            parts.append("Kasus: " + "/".join(g.cases))
        if g.notes:
            parts.append(g.notes)
    return ", ".join(parts) or "—"


def _lesson_filename(lesson: Lesson) -> str:
    return f"L{lesson.id:02d}_{_slugify(lesson.title_de)}"


def _module_essay_filename(module_id: int, slug: str) -> str:
    return f"M{module_id:02d}_{_slugify(slug)}"


def _render_exercise_md(ex_dict: dict[str, Any], idx: int) -> str:
    etype = ex_dict["type"]
    lines = [f"### Aufgabe {idx}: {_type_label(etype)}", f"{ex_dict['prompt_de']}", ""]

    if etype == "audio_comprehension":
        lines.append(f"> **Hörtext (vorlesen lassen):** {ex_dict['audio_text_ru']}")
        lines.append("")
        for i, opt in enumerate(ex_dict["options"], 1):
            lines.append(f"- {i}. {opt}")
        ans = ex_dict["options"][ex_dict["correct_index"]]
        detail = f"**Richtige Antwort:** {ans}\n\n{ex_dict['explanation_de']}"
    elif etype == "word_bank":
        pool = list(ex_dict["target_tokens"]) + list(ex_dict["distractors"])
        lines.append("**Wortbausteine:** " + " · ".join(f"`{t}`" for t in pool))
        detail = f"**Lösungssatz:** {ex_dict['translation_ru']}\n\n{ex_dict['explanation_de']}"
    elif etype == "grammar_cloze":
        lines.append(f"**Satz:** {ex_dict['sentence_ru']}  \n*({ex_dict['sentence_de']})*")
        lines.append("")
        lines.append("**Auswahl:** " + " · ".join(f"`{o}`" for o in ex_dict["options"]))
        ans = ex_dict["options"][ex_dict["correct_index"]]
        detail = f"**Richtige Form:** `{ans}`\n\n{ex_dict['explanation_de']}"
    elif etype == "reading_comprehension":
        lines.append(f"> {ex_dict['passage_ru']}")
        lines.append("")
        lines.append(f"**Frage:** {ex_dict['question_de']}")
        for i, opt in enumerate(ex_dict["options"], 1):
            lines.append(f"- {i}. {opt}")
        ans = ex_dict["options"][ex_dict["correct_index"]]
        detail = f"**Richtige Antwort:** {ans}\n\n{ex_dict['explanation_de']}"
    elif etype == "minimal_pair":
        lines.append(f"**Fokus:** {ex_dict['phonetic_focus_de']}  \n**Gesprochenes Wort:** {ex_dict['audio_text_ru']}")
        lines.append("")
        for i, opt in enumerate(ex_dict["options"], 1):
            lines.append(f"- {i}. {opt['ru']} (*{opt['german']}*)")
        ans_opt = ex_dict["options"][ex_dict["correct_index"]]
        detail = f"**Gesuchtes Wort:** {ans_opt['ru']} — {ans_opt['german']}\n\n{ex_dict['explanation_de']}"
    elif etype == "matching_pairs":
        lines.append("| Links | Rechts |")
        lines.append("| --- | --- |")
        for p in ex_dict["pairs"]:
            left = p.get("audio_ru") or p["left"]
            lines.append(f"| {_esc_cell(left)} | ? |")
        ans_lines = "\n".join(f"- {p.get('audio_ru') or p['left']} ↔ {p['right']}" for p in ex_dict["pairs"])
        detail = f"**Zuordnung:**\n{ans_lines}\n\n{ex_dict['explanation_de']}"
    else:
        detail = ex_dict.get("explanation_de", "")

    lines.append("")
    lines.append("<details>")
    lines.append("<summary>Lösung anzeigen</summary>")
    lines.append("")
    lines.append(detail)
    lines.append("")
    lines.append("</details>")
    return "\n".join(lines)


def _type_label(t: str) -> str:
    return {
        "audio_comprehension": "Hörverstehen",
        "word_bank": "Satzbau (Wortbank)",
        "grammar_cloze": "Grammatik-Lückentext",
        "reading_comprehension": "Leseverstehen",
        "minimal_pair": "Minimalpaar & Phonetik",
        "matching_pairs": "Paare zuordnen",
    }.get(t, t)


def _extract_block(content: str, start_marker: str, end_marker: str) -> str | None:
    pattern = re.escape(start_marker) + r"(.*?)" + re.escape(end_marker)
    m = re.search(pattern, content, flags=re.DOTALL)
    if not m:
        return None
    return m.group(1).strip()


def _extract_frontmatter_int(content: str, key: str) -> int | None:
    m = re.search(rf"^{re.escape(key)}:\s*(\d+)\s*$", content, flags=re.MULTILINE)
    return int(m.group(1)) if m else None


async def import_obsidian_edits(session: AsyncSession, lang: str = "ru") -> dict[str, int]:
    """Pull user notes & custom vocabulary written inside Obsidian back into SQLite."""
    adapter = get_adapter(lang)
    vault_dir = adapter.obsidian_export_dir
    stats = {"lesson_notes_imported": 0, "vocab_notes_imported": 0, "custom_vocab_imported": 0}
    if not vault_dir.exists():
        return stats

    store = get_store(lang)

    # 1. Import lesson user notes from 02_Lektionen/*.md
    lessons_dir = vault_dir / "02_Lektionen"
    if lessons_dir.exists():
        for md_file in sorted(lessons_dir.glob("*.md")):
            text = md_file.read_text(encoding="utf-8")
            lid = _extract_frontmatter_int(text, "lesson_id")
            if lid is None:
                continue
            note_block = _extract_block(text, _USER_NOTES_START, _USER_NOTES_END)
            if note_block is None:
                continue
            # Ignore default placeholder comment line
            cleaned_lines = [
                line for line in note_block.splitlines()
                if not line.strip().startswith("<!--") and "Eigene Notizen hier eintragen" not in line
            ]
            cleaned = "\n".join(cleaned_lines).strip()
            existing = (
                await session.execute(
                    select(LessonNote).where(
                        LessonNote.language_code == lang,
                        LessonNote.lesson_id == lid,
                    )
                )
            ).scalar_one_or_none()
            if cleaned:
                if existing is None:
                    session.add(LessonNote(language_code=lang, lesson_id=lid, user_note=cleaned))
                    stats["lesson_notes_imported"] += 1
                elif existing.user_note != cleaned:
                    existing.user_note = cleaned
                    stats["lesson_notes_imported"] += 1

    # 2. Import vocab notes & custom vocab from Vokabelheft.md
    vh_path = vault_dir / "Vokabelheft.md"
    if vh_path.exists():
        text = vh_path.read_text(encoding="utf-8")

        # Parse table rows that have a vocab ID in the hidden comment or last column
        # Format: | Wort | Translit. | Wortart | Grammatik | Deutsch | Beispielsatz | FSRS | Notizen | ID |
        for line in text.splitlines():
            if not line.startswith("|") or line.startswith("| ---"):
                continue
            cols = [c.strip() for c in line.strip().strip("|").split("|")]
            if len(cols) >= 9 and cols[8].startswith("`ru_"):
                vid = cols[8].strip("` ")
                note_val = cols[7].strip()
                if note_val == "—":
                    note_val = ""
                if vid in store.vocab_by_id:
                    entry = (
                        await session.execute(
                            select(VokabelheftEntry).where(
                                VokabelheftEntry.language_code == lang,
                                VokabelheftEntry.vocab_id == vid,
                            )
                        )
                    ).scalar_one_or_none()
                    if entry is not None and entry.user_note != note_val:
                        entry.user_note = note_val
                        stats["vocab_notes_imported"] += 1

        # Custom vocab block: lines like "- слово | Wort | n. | Notiz"
        custom_block = _extract_block(text, _CUSTOM_VOCAB_START, _CUSTOM_VOCAB_END)
        if custom_block:
            for line in custom_block.splitlines():
                line = line.strip()
                if not line.startswith("|") or line.startswith("| ---") or "Russisch" in line:
                    continue
                cols = [c.strip() for c in line.strip("|").split("|")]
                if len(cols) < 2 or not cols[0] or cols[0] == "—":
                    continue
                word = cols[0]
                plain = adapter.strip_accents(word).lower().strip()
                german = cols[1]
                pos = cols[2] if len(cols) >= 3 else "phrase"
                grammar_note = cols[3] if len(cols) >= 4 else ""
                user_note = cols[4] if len(cols) >= 5 else ""
                existing_cv = (
                    await session.execute(
                        select(CustomVocabEntry).where(
                            CustomVocabEntry.language_code == lang,
                            CustomVocabEntry.plain == plain,
                        )
                    )
                ).scalar_one_or_none()
                if existing_cv is None:
                    session.add(
                        CustomVocabEntry(
                            language_code=lang,
                            word=word,
                            plain=plain,
                            german=german,
                            pos=pos,
                            grammar_note=grammar_note,
                            user_note=user_note,
                        )
                    )
                    stats["custom_vocab_imported"] += 1
                else:
                    existing_cv.word = word
                    existing_cv.german = german
                    existing_cv.pos = pos
                    existing_cv.grammar_note = grammar_note
                    existing_cv.user_note = user_note

    await session.commit()
    return stats


async def export_vokabelheft_md(session: AsyncSession, lang: str = "ru") -> Path:
    adapter = get_adapter(lang)
    vault_dir = adapter.obsidian_export_dir
    vault_dir.mkdir(parents=True, exist_ok=True)
    store = get_store(lang)

    entries = (
        await session.execute(
            select(VokabelheftEntry)
            .where(VokabelheftEntry.language_code == lang)
            .order_by(VokabelheftEntry.module_id, VokabelheftEntry.lesson_id, VokabelheftEntry.id)
        )
    ).scalars().all()

    cards = (
        await session.execute(
            select(FsrsCard).where(
                FsrsCard.language_code == lang,
                FsrsCard.item_type == "vocab",
            )
        )
    ).scalars().all()
    cards_by_vid = {c.item_id: c for c in cards}

    custom_rows = (
        await session.execute(
            select(CustomVocabEntry)
            .where(CustomVocabEntry.language_code == lang)
            .order_by(CustomVocabEntry.created_at)
        )
    ).scalars().all()

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines: list[str] = [
        "---",
        "tags: [russisch, lingo, vokabelheft]",
        "language: ru",
        f"total_unlocked: {len(entries)}",
        f"updated_at: \"{now_iso}\"",
        "---",
        "",
        "# Vokabelheft — Russisch (LingoStudio)",
        "",
        "Dieses Dokument wird **automatisch** von LingoStudio aktualisiert, sobald du eine Lektion abschließt oder ein Wort aus einem Lesetext speicherst.",
        "Du kannst die Spalte **Notizen** bearbeiten oder eigene Einträge im Abschnitt *Eigene Vokabeln* ergänzen — beim nächsten Sync in der App werden sie automatisch übernommen.",
        "",
        f"**Freigeschaltete Vokabeln:** {len(entries)} | **Eigene Einträge:** {len(custom_rows)} | **Zuletzt aktualisiert:** {now_iso}",
        "",
    ]

    if not entries:
        lines += [
            "> [!info] Noch keine Vokabeln freigeschaltet",
            "> Schließe **Lektion 1** in LingoStudio ab (oder speichere ein Wort beim Lesen), damit dein persönliches Vokabelheft hier automatisch befüllt wird.",
            "",
        ]
    else:
        grouped: dict[int, list[VokabelheftEntry]] = {}
        for e in entries:
            grouped.setdefault(e.module_id, []).append(e)

        for mod_id in sorted(grouped):
            mod = store.modules_by_id.get(mod_id)
            mod_title = f"Modul {mod_id}: {mod.title_de}" if mod else f"Modul {mod_id}"
            lines.append(f"## {mod_title}")
            lines.append("")
            lines.append("| Russisch | Translit. | Wortart | Grammatik | Deutsch | Beispielsatz | FSRS | Notizen | ID |")
            lines.append("| --- | --- | --- | --- | --- | --- | --- | --- | --- |")
            for e in grouped[mod_id]:
                indexed = store.vocab_by_id.get(e.vocab_id)
                if not indexed:
                    continue
                v = indexed.item
                card = cards_by_vid.get(e.vocab_id)
                fsrs_label = mastery_label_de(card.state, card.scheduled_days, card.reps) if card else "Neu"
                star = "⭐ " if e.bookmarked else ""
                note_cell = _esc_cell(e.user_note) if e.user_note else "—"
                ex_cell = f"{_esc_cell(v.example_ru)} (*{_esc_cell(v.example_de)}*)"
                lines.append(
                    f"| {star}**{_esc_cell(v.word)}** | {_esc_cell(v.transliteration)} | {v.pos} "
                    f"| {_esc_cell(_format_grammar_meta(v))} | {_esc_cell(v.german)} | {ex_cell} "
                    f"| {fsrs_label} | {note_cell} | `{v.id}` |"
                )
            lines.append("")

    lines += [
        "## Eigene Vokabeln (Bi-Direktionaler Sync)",
        "",
        "Trage hier eigene Wörter in die Tabelle ein — sie bleiben beim Re-Export erhalten und werden nach LingoStudio importiert.",
        "",
        _CUSTOM_VOCAB_START,
        "| Russisch | Deutsch | Wortart | Grammatik | Notiz |",
        "| --- | --- | --- | --- | --- |",
    ]
    for cv in custom_rows:
        lines.append(
            f"| {_esc_cell(cv.word)} | {_esc_cell(cv.german)} | {_esc_cell(cv.pos)} "
            f"| {_esc_cell(cv.grammar_note)} | {_esc_cell(cv.user_note)} |"
        )
    lines += [
        _CUSTOM_VOCAB_END,
        "",
    ]

    out_path = vault_dir / "Vokabelheft.md"
    out_path.write_text("\n".join(lines), encoding="utf-8")
    return out_path


async def export_all_obsidian(session: AsyncSession, lang: str = "ru", sync_first: bool = True) -> dict[str, Any]:
    """Export entire curriculum + progress + Vokabelheft into Obsidian Markdown files."""
    if sync_first:
        sync_stats = await import_obsidian_edits(session, lang=lang)
    else:
        sync_stats = {}

    adapter = get_adapter(lang)
    vault_dir = adapter.obsidian_export_dir
    grammar_dir = vault_dir / "01_Grammatik"
    lessons_dir = vault_dir / "02_Lektionen"
    readings_dir = vault_dir / "03_Lesetexte_und_Kultur"
    for d in (vault_dir, grammar_dir, lessons_dir, readings_dir):
        d.mkdir(parents=True, exist_ok=True)

    store = get_store(lang)

    # Fetch DB notes and progress
    notes_rows = (
        await session.execute(select(LessonNote).where(LessonNote.language_code == lang))
    ).scalars().all()
    notes_by_lesson = {n.lesson_id: n.user_note for n in notes_rows}

    progress_rows = (
        await session.execute(select(LessonProgress).where(LessonProgress.language_code == lang))
    ).scalars().all()
    progress_by_lesson = {p.lesson_id: p for p in progress_rows}

    # 1. Export 01_Grammatik/
    grammar_count = 0
    for ch in store.grammar_list:
        out_file = grammar_dir / f"{ch.filename}.md"
        related_links = []
        for lid in ch.related_lessons:
            les = store.lessons_by_id.get(lid)
            if les:
                related_links.append(f"[[{_lesson_filename(les)}|Lektion {lid}: {les.title_de}]]")

        lines = [
            "---",
            f"tags: [russisch, lingo, grammatik, referenz]",
            f"chapter_id: {ch.id}",
            f"level: \"{ch.level_range}\"",
            "---",
            "",
            f"# {ch.title_de}",
            "",
            f"*Niveau: {ch.level_range}* | Zurück zur [[00_Uebersicht_und_Lernplan|Übersicht]]",
            "",
            ch.summary_de,
            "",
        ]
        for sec in ch.sections:
            lines.append(f"## {sec.heading_de}")
            lines.append("")
            lines.append(sec.body_md.strip())
            lines.append("")
            for tbl in sec.tables:
                lines.append(f"**{tbl.caption_de}**")
                lines.append("")
                lines.append("| " + " | ".join(_esc_cell(h) for h in tbl.headers) + " |")
                lines.append("| " + " | ".join("---" for _ in tbl.headers) + " |")
                for row in tbl.rows:
                    lines.append("| " + " | ".join(_esc_cell(c) for c in row) + " |")
                lines.append("")
        if ch.merkkaesten:
            lines.append("## Merkkästen")
            lines.append("")
            for mk in ch.merkkaesten:
                lines.append(_format_merkkasten(mk))
                lines.append("")
        if related_links:
            lines.append("## Zugehörige Lektionen")
            lines.append("")
            for lk in related_links:
                lines.append(f"- {lk}")
            lines.append("")
        out_file.write_text("\n".join(lines), encoding="utf-8")
        grammar_count += 1

    # 2. Export 02_Lektionen/
    lesson_count = 0
    for lid in sorted(store.lessons_by_id):
        lesson = store.lessons_by_id[lid]
        mod = store.modules_by_id.get(lesson.module_id)
        prog = progress_by_lesson.get(lid)
        status_label = prog.status if prog else "locked"
        out_file = lessons_dir / f"{_lesson_filename(lesson)}.md"
        user_note = notes_by_lesson.get(lid, "")

        lines = [
            "---",
            f"tags: [russisch, lingo, lektion, modul-{lesson.module_id}]",
            f"module: {lesson.module_id}",
            f"lesson_id: {lesson.id}",
            f"level: \"{lesson.level}\"",
            f"status: {status_label}",
            f"vocab_count: {len(lesson.vocabulary)}",
            "---",
            "",
            f"# Lektion {lesson.id}: {lesson.title_de}",
            f"### {lesson.title_ru}",
            "",
            f"*{lesson.subtitle_de}*  ",
            f"**Modul:** {lesson.module_id} — {mod.title_de if mod else ''} | **Niveau:** {lesson.level} | **Dauer:** ca. {lesson.estimated_minutes} Min. | [[00_Uebersicht_und_Lernplan|Übersicht]] · [[Vokabelheft|Vokabelheft]]",
            "",
            lesson.summary_de,
            "",
            "## Grammatik & Konzepte",
            "",
        ]
        for sec in lesson.grammar_sections:
            lines.append(f"### {sec.heading_de}")
            lines.append("")
            lines.append(sec.body_md.strip())
            lines.append("")
            if sec.examples:
                lines.append("**Beispiele:**")
                lines.append("")
                for ex in sec.examples:
                    note = f" *({ex.note_de})*" if ex.note_de else ""
                    lines.append(f"- **{ex.ru}** — {ex.de}{note}")
                lines.append("")

        lines.append("## Merkkästen")
        lines.append("")
        for mk in lesson.merkkaesten:
            lines.append(_format_merkkasten(mk))
            lines.append("")

        lines.append(f"> [!info] {lesson.cultural_note.title_de}")
        for cl in lesson.cultural_note.body_md.strip().splitlines():
            lines.append(f"> {cl}" if cl.strip() else ">")
        lines.append("")

        lines.append(f"## Wortschatz ({len(lesson.vocabulary)} Einträge)")
        lines.append("")
        lines.append("| Russisch | Translit. | Wortart | Grammatik | Deutsch | Beispielsatz |")
        lines.append("| --- | --- | --- | --- | --- | --- |")
        for v in lesson.vocabulary:
            ex_str = f"{_esc_cell(v.example_ru)} (*{_esc_cell(v.example_de)}*)"
            lines.append(
                f"| **{_esc_cell(v.word)}** | {_esc_cell(v.transliteration)} | {v.pos} "
                f"| {_esc_cell(_format_grammar_meta(v))} | {_esc_cell(v.german)} | {ex_str} |"
            )
        lines.append("")

        lines.append("## Dialoge")
        lines.append("")
        for dlg in lesson.dialogues:
            lines.append(f"### {dlg.title_de} ({dlg.title_ru})")
            lines.append(f"*{dlg.context_de}*")
            lines.append("")
            lines.append("| Sprecher | Russisch | Deutsch | Hinweis |")
            lines.append("| --- | --- | --- | --- |")
            for dl in dlg.lines:
                lines.append(
                    f"| **{_esc_cell(dl.speaker)}** | {_esc_cell(dl.ru)} | {_esc_cell(dl.de)} | {_esc_cell(dl.note_de)} |"
                )
            lines.append("")

        if lesson.reading_passage:
            rp = lesson.reading_passage
            lines.append(f"## Lesetext: {rp.title_de} ({rp.title_ru})")
            lines.append("")
            lines.append(rp.text_ru.strip())
            lines.append("")
            if rp.notes_de:
                lines.append(f"*Sprachhinweise:* {rp.notes_de}")
                lines.append("")
            lines.append("<details>")
            lines.append("<summary>Deutsche Übersetzung anzeigen</summary>")
            lines.append("")
            lines.append(rp.translation_de.strip())
            lines.append("")
            lines.append("</details>")
            lines.append("")

        lines.append(f"## Selbsttest-Übungen ({len(lesson.exercises)} Aufgaben)")
        lines.append("")
        for idx, ex in enumerate(lesson.exercises, 1):
            lines.append(_render_exercise_md(ex.model_dump(), idx))
            lines.append("")

        lines.append("## Eigene Notizen")
        lines.append("")
        lines.append(_USER_NOTES_START)
        lines.append(user_note if user_note else "<!-- Eigene Notizen hier eintragen — bleiben beim Sync erhalten -->")
        lines.append(_USER_NOTES_END)
        lines.append("")

        out_file.write_text("\n".join(lines), encoding="utf-8")
        lesson_count += 1

    # 3. Export 03_Lesetexte_und_Kultur/
    essay_count = 0
    for mod_id in sorted(store.modules_by_id):
        mod = store.modules_by_id[mod_id]
        essay = mod.reading_essay
        out_file = readings_dir / f"{_module_essay_filename(mod.id, mod.slug)}.md"
        lines = [
            "---",
            f"tags: [russisch, lingo, lesetext, kultur, modul-{mod.id}]",
            f"module: {mod.id}",
            f"level: \"{mod.level}\"",
            "---",
            "",
            f"# {essay.title_de}",
            f"### {essay.title_ru}",
            "",
            f"**Modul {mod.id}:** {mod.title_de} | **Thema:** {essay.theme} | [[00_Uebersicht_und_Lernplan|Übersicht]]",
            "",
            "## Lesetext (mit Betonungszeichen)",
            "",
            essay.text_ru.strip(),
            "",
            "<details>",
            "<summary>Deutsche Übersetzung anzeigen</summary>",
            "",
            essay.translation_de.strip(),
            "",
            "</details>",
            "",
            "> [!info] Kultur & Geschichte",
        ]
        for cl in essay.cultural_context_de.strip().splitlines():
            lines.append(f"> {cl}" if cl.strip() else ">")
        lines += [
            "",
            "## Glossar",
            "",
            "| Wort | Deutsch | Hinweis |",
            "| --- | --- | --- |",
        ]
        for g in essay.glossary:
            lines.append(f"| **{_esc_cell(g.word)}** | {_esc_cell(g.german)} | {_esc_cell(g.note)} |")
        lines += [
            "",
            "## Verständnisfragen",
            "",
        ]
        for qi, q in enumerate(essay.comprehension_questions, 1):
            lines.append(f"### Frage {qi}")
            lines.append(q.question_de)
            lines.append("")
            for oi, opt in enumerate(q.options, 1):
                lines.append(f"- {oi}. {opt}")
            ans = q.options[q.correct_index]
            lines += [
                "",
                "<details>",
                "<summary>Lösung anzeigen</summary>",
                "",
                f"**Richtig:** {ans}",
                "",
                q.explanation_de,
                "",
                "</details>",
                "",
            ]
        out_file.write_text("\n".join(lines), encoding="utf-8")
        essay_count += 1

    # 4. Export 00_Uebersicht_und_Lernplan.md
    total_vocab = len(store.vocab_by_id)
    total_unique = len({v.item.plain.lower() for v in store.vocab_by_id.values()})
    completed_count = sum(1 for p in progress_rows if p.status == "completed")
    overview_lines = [
        "---",
        "tags: [russisch, lingo, uebersicht, lernplan]",
        "language: ru",
        "level_range: \"A0 → B1\"",
        f"modules: {len(store.modules_by_id)}",
        f"lessons: {len(store.lessons_by_id)}",
        f"unique_vocab: {total_unique}",
        "---",
        "",
        "# LingoStudio — Russisch Lernplan (A0 → B1)",
        "",
        f"Vollständiger, lehrbuchartiger Selbstlernkurs für **Alltagsverständnis im Russischen** (Hören, Lesen, Grammatik, Wortschatz).",
        "",
        f"- **Module:** {len(store.modules_by_id)}",
        f"- **Lektionen:** {len(store.lessons_by_id)} (abgeschlossen: {completed_count})",
        f"- **Wortschatz:** {total_unique} eindeutige Wörter ({total_vocab} Lektionseinträge)",
        f"- **Vokabelheft:** [[Vokabelheft|Persönliches Vokabelheft öffnen]]",
        "",
        "## Grammatik-Kompendium",
        "",
    ]
    for ch in store.grammar_list:
        overview_lines.append(f"- [[{ch.filename}|{ch.title_de}]] (*{ch.level_range}*)")
    overview_lines += ["", "## Modulübersicht & Lektionen", ""]

    for mod_id in sorted(store.modules_by_id):
        mod = store.modules_by_id[mod_id]
        essay_link = f"[[{_module_essay_filename(mod.id, mod.slug)}|{mod.reading_essay.title_de}]]"
        overview_lines.append(f"### Modul {mod.id}: {mod.title_de} (`{mod.level}`)")
        overview_lines.append(f"*{mod.title_ru}* — {mod.summary_de}")
        overview_lines.append("")
        overview_lines.append(f"**Lesetext & Kultur:** {essay_link}")
        overview_lines.append("")
        overview_lines.append("| Lektion | Titel | Status | Vokabeln |")
        overview_lines.append("| --- | --- | --- | --- |")
        for lid in mod.lesson_ids:
            les = store.lessons_by_id.get(lid)
            if not les:
                continue
            prog = progress_by_lesson.get(lid)
            st = "✅ Fertig" if prog and prog.status == "completed" else ("🔓 Offen" if prog and prog.status == "available" else "🔒 Gesperrt")
            link = f"[[{_lesson_filename(les)}|{les.title_de}]]"
            overview_lines.append(f"| L{lid:02d} | {link} | {st} | {len(les.vocabulary)} |")
        overview_lines.append("")

    (vault_dir / "00_Uebersicht_und_Lernplan.md").write_text("\n".join(overview_lines), encoding="utf-8")

    # 5. Export Vokabelheft.md
    vh_path = await export_vokabelheft_md(session, lang=lang)

    return {
        "vault_dir": str(vault_dir),
        "grammar_files": grammar_count,
        "lesson_files": lesson_count,
        "essay_files": essay_count,
        "vokabelheft": str(vh_path),
        "sync_imported": sync_stats,
    }
