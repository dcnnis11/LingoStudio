#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.models import GrammarChapter, LanguageMeta, Lesson, Module, RootFamily

RU_DIR = BASE_DIR / "curriculum" / "ru"
VOWELS_RE = re.compile(r"[аеёиоуыэюяАЕЁИОУЫЭЮЯ]")
ALLOWED_EX_TYPES = {
    "audio_comprehension",
    "word_bank",
    "grammar_cloze",
    "reading_comprehension",
    "minimal_pair",
    "matching_pairs",
}


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    # 1. meta.json
    meta_path = RU_DIR / "meta.json"
    if not meta_path.exists():
        errors.append("Missing curriculum/ru/meta.json")
    else:
        try:
            meta = LanguageMeta.model_validate(json.loads(meta_path.read_text(encoding="utf-8")))
            if len(meta.modules) != 10:
                errors.append(f"Expected 10 modules in meta.json, found {len(meta.modules)}")
        except Exception as exc:
            errors.append(f"meta.json validation failed: {exc}")

    # 2. Modules (0..9)
    modules: dict[int, Module] = {}
    for mid in range(10):
        mp = RU_DIR / "modules" / f"module_{mid:02d}.json"
        if not mp.exists():
            errors.append(f"Missing {mp.name}")
            continue
        try:
            mod = Module.model_validate(json.loads(mp.read_text(encoding="utf-8")))
            modules[mid] = mod
        except Exception as exc:
            errors.append(f"{mp.name} validation failed: {exc}")

    # 3. Lessons (1..42)
    lessons: dict[int, Lesson] = {}
    all_plain_vocab: list[str] = []
    ex_type_counts: Counter[str] = Counter()
    unstressed_multisyllable = 0
    total_dialogues = 0
    reading_passages = 0

    for lid in range(1, 43):
        lp = RU_DIR / "lessons" / f"lesson_{lid:02d}.json"
        if not lp.exists():
            errors.append(f"Missing {lp.name}")
            continue
        try:
            les = Lesson.model_validate(json.loads(lp.read_text(encoding="utf-8")))
            lessons[lid] = les
        except Exception as exc:
            errors.append(f"{lp.name} validation failed: {exc}")
            continue

        if len(les.vocabulary) < 35:
            warnings.append(f"{lp.name}: only {len(les.vocabulary)} vocab items (target >= 35)")

        for v in les.vocabulary:
            all_plain_vocab.append(v.plain.lower().strip())
            # Single-word multi-syllable check
            if " " not in v.word.strip() and "-" not in v.word.strip():
                vcount = len(VOWELS_RE.findall(v.plain))
                if vcount >= 2 and "\u0301" not in v.word and "ё" not in v.word.lower():
                    unstressed_multisyllable += 1

        if not (12 <= len(les.exercises) <= 22):
            errors.append(f"{lp.name}: expected 12-22 exercises, found {len(les.exercises)}")

        for ex in les.exercises:
            if ex.type not in ALLOWED_EX_TYPES:
                errors.append(f"{lp.name}: disallowed exercise type {ex.type!r}")
            ex_type_counts[ex.type] += 1
            if ex.type == "matching_pairs" and ex.mode == "audio_cyrillic":
                for p in ex.pairs:
                    if not p.audio_ru:
                        errors.append(f"{lp.name} ({ex.id}): audio_cyrillic pair missing audio_ru")

        total_dialogues += len(les.dialogues)
        for d in les.dialogues:
            if len(d.lines) < 4:
                warnings.append(f"{lp.name} ({d.id}): dialogue has only {len(d.lines)} lines")
        if les.reading_passage:
            reading_passages += 1

    # 4. Grammar chapters (11)
    grammar_files = sorted((RU_DIR / "grammar").glob("*.json"))
    if len(grammar_files) != 11:
        errors.append(f"Expected 11 grammar chapters, found {len(grammar_files)}")
    for gp in grammar_files:
        try:
            GrammarChapter.model_validate(json.loads(gp.read_text(encoding="utf-8")))
        except Exception as exc:
            errors.append(f"grammar/{gp.name} validation failed: {exc}")

    # 5. Roots (Wortbaukasten)
    roots_path = RU_DIR / "roots.json"
    root_count = 0
    derivation_count = 0
    if not roots_path.exists():
        errors.append("Missing curriculum/ru/roots.json")
    else:
        try:
            raw_roots = json.loads(roots_path.read_text(encoding="utf-8"))
            roots = [RootFamily.model_validate(r) for r in raw_roots]
            root_count = len(roots)
            derivation_count = sum(len(r.derivations) for r in roots)
            if root_count < 20:
                errors.append(f"Expected >= 20 root families, found {root_count}")
        except Exception as exc:
            errors.append(f"roots.json validation failed: {exc}")

    unique_vocab = len(set(all_plain_vocab))
    if unique_vocab < 1500:
        errors.append(f"Expected >= 1,500 unique vocab words (target 1,600+), found {unique_vocab}")
    elif unique_vocab < 1600:
        warnings.append(f"Unique vocab is {unique_vocab} (slightly under 1,600 target)")

    print("=== LingoStudio Russian Curriculum Validation Report ===")
    print(f"Modules:            {len(modules)} / 10")
    print(f"Lessons:            {len(lessons)} / 42")
    print(f"Grammar Chapters:   {len(grammar_files)} / 11")
    print(f"Root Families:      {root_count} ({derivation_count} derivations)")
    print(f"Total Vocab Entries:{len(all_plain_vocab)}")
    print(f"Unique Plain Vocab: {unique_vocab}")
    print(f"Dialogues:          {total_dialogues}")
    print(f"Reading Passages:   {reading_passages} lessons + {len(modules)} module essays")
    print(f"Exercises Total:    {sum(ex_type_counts.values())}")
    for etype, cnt in sorted(ex_type_counts.items()):
        print(f"  - {etype}: {cnt}")
    if unstressed_multisyllable:
        print(f"Unstressed multisyllable single-word vocab (info): {unstressed_multisyllable}")

    if warnings:
        print(f"\nWarnings ({len(warnings)}):")
        for w in warnings[:25]:
            print(f"  [WARN] {w}")
        if len(warnings) > 25:
            print(f"  ... and {len(warnings) - 25} more warnings")

    if errors:
        print(f"\nERRORS ({len(errors)}):")
        for e in errors:
            print(f"  [ERR]  {e}")
        return 1

    print("\nSUCCESS: Curriculum passed all validation checks!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
