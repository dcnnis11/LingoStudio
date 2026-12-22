from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from backend.config import settings
from backend.language_adapter import RussianAdapter, get_adapter
from backend.models import (
    GrammarChapter,
    LanguageMeta,
    Lesson,
    Module,
    RootFamily,
    VocabItem,
)

logger = logging.getLogger(__name__)


@dataclass
class IndexedVocab:
    item: VocabItem
    lesson_id: int
    module_id: int
    lesson_title_de: str
    translit_alt: str


@dataclass
class CurriculumStore:
    language_code: str
    meta: LanguageMeta | None = None
    modules_by_id: dict[int, Module] = field(default_factory=dict)
    lessons_by_id: dict[int, Lesson] = field(default_factory=dict)
    vocab_by_id: dict[str, IndexedVocab] = field(default_factory=dict)
    vocab_by_plain: dict[str, list[IndexedVocab]] = field(default_factory=dict)
    exercises_by_id: dict[str, tuple[int, dict[str, Any]]] = field(default_factory=dict)
    grammar_by_slug: dict[str, GrammarChapter] = field(default_factory=dict)
    grammar_list: list[GrammarChapter] = field(default_factory=list)
    roots_list: list[RootFamily] = field(default_factory=list)
    loaded: bool = False

    def lookup_word(self, query: str) -> IndexedVocab | None:
        adapter = get_adapter(self.language_code)
        if isinstance(adapter, RussianAdapter):
            candidates = adapter.candidate_stems(query)
        else:
            candidates = [adapter.normalize_search_key(query)]

        if not candidates:
            return None

        # 1. Exact plain match (preserving ё and replacing ё->е)
        for cand in candidates[:2]:
            hits = self.vocab_by_plain.get(cand)
            if hits:
                return hits[0]

        # 2. Stem exact match (e.g. "книгу" -> stem "книг" matches "книга")
        for cand in candidates[1:]:
            if len(cand) < 3:
                continue
            hits = self.vocab_by_plain.get(cand)
            if hits:
                return hits[0]

        # 3. Prefix match for inflected Russian words (e.g. "читаю" -> "чита" -> "читать")
        best_match: IndexedVocab | None = None
        best_score = 999
        for cand in candidates:
            if len(cand) < 3:
                continue
            for plain_key, hits in self.vocab_by_plain.items():
                if plain_key.startswith(cand) and abs(len(plain_key) - len(cand)) <= 4:
                    score = abs(len(plain_key) - len(cand))
                    if score < best_score:
                        best_score = score
                        best_match = hits[0]
            if best_match is not None:
                return best_match

        return None


_STORES: dict[str, CurriculumStore] = {}


def load_curriculum(lang: str = "ru", force: bool = False) -> CurriculumStore:
    if lang in _STORES and _STORES[lang].loaded and not force:
        return _STORES[lang]

    base = settings.curriculum_dir / lang
    store = CurriculumStore(language_code=lang)
    adapter = get_adapter(lang)

    if not base.exists():
        logger.warning("Curriculum directory %s does not exist yet.", base)
        _STORES[lang] = store
        return store

    meta_path = base / "meta.json"
    if meta_path.exists():
        store.meta = LanguageMeta.model_validate(json.loads(meta_path.read_text(encoding="utf-8")))

    modules_dir = base / "modules"
    if modules_dir.exists():
        for p in sorted(modules_dir.glob("module_*.json")):
            mod = Module.model_validate(json.loads(p.read_text(encoding="utf-8")))
            store.modules_by_id[mod.id] = mod

    lessons_dir = base / "lessons"
    if lessons_dir.exists():
        for p in sorted(lessons_dir.glob("lesson_*.json")):
            lesson = Lesson.model_validate(json.loads(p.read_text(encoding="utf-8")))
            store.lessons_by_id[lesson.id] = lesson
            for v in lesson.vocabulary:
                translit_alt = (
                    adapter.transliterate_de(v.word)
                    if isinstance(adapter, RussianAdapter)
                    else adapter.transliterate(v.word)
                )
                indexed = IndexedVocab(
                    item=v,
                    lesson_id=lesson.id,
                    module_id=lesson.module_id,
                    lesson_title_de=lesson.title_de,
                    translit_alt=translit_alt,
                )
                store.vocab_by_id[v.id] = indexed
                plain_key = adapter.strip_accents(v.plain).lower().strip()
                store.vocab_by_plain.setdefault(plain_key, []).append(indexed)
                yo_key = plain_key.replace("ё", "е")
                if yo_key != plain_key:
                    store.vocab_by_plain.setdefault(yo_key, []).append(indexed)
            for ex in lesson.exercises:
                store.exercises_by_id[ex.id] = (lesson.id, ex.model_dump())

    grammar_dir = base / "grammar"
    if grammar_dir.exists():
        chapters: list[GrammarChapter] = []
        for p in sorted(grammar_dir.glob("*.json")):
            ch = GrammarChapter.model_validate(json.loads(p.read_text(encoding="utf-8")))
            chapters.append(ch)
            store.grammar_by_slug[ch.slug] = ch
        chapters.sort(key=lambda c: c.id)
        store.grammar_list = chapters

    roots_path = base / "roots.json"
    if roots_path.exists():
        raw_roots = json.loads(roots_path.read_text(encoding="utf-8"))
        store.roots_list = [RootFamily.model_validate(r) for r in raw_roots]

    store.loaded = True
    _STORES[lang] = store
    logger.info(
        "Loaded %s curriculum: %d modules, %d lessons, %d vocab, %d grammar chapters, %d roots",
        lang,
        len(store.modules_by_id),
        len(store.lessons_by_id),
        len(store.vocab_by_id),
        len(store.grammar_list),
        len(store.roots_list),
    )
    return store


def get_store(lang: str = "ru") -> CurriculumStore:
    return load_curriculum(lang)
