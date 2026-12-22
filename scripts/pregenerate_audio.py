#!/usr/bin/env python3
from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.curriculum_loader import load_curriculum
from backend.tts_service import compute_cache_path, get_or_generate_audio


def collect_items(module_ids: set[int] | None, include_roots: bool = False) -> list[tuple[str, str]]:
    store = load_curriculum("ru", force=True)
    seen: set[tuple[str, str]] = set()
    items: list[tuple[str, str]] = []

    def add(voice: str, text: str):
        text = (text or "").strip()
        if not text:
            return
        v = voice if voice in ("male", "female") else "female"
        try:
            clean, vid, _ = compute_cache_path(text, voice=v, lang="ru")
        except ValueError:
            return
        key = (v, clean)
        if key not in seen:
            seen.add(key)
            items.append((v, clean))

    for mid in sorted(store.modules_by_id):
        if module_ids is not None and mid not in module_ids:
            continue
        mod = store.modules_by_id[mid]
        for para in mod.reading_essay.text_ru.split("\n\n"):
            add("female", para.strip())

        for lid in mod.lesson_ids:
            les = store.lessons_by_id.get(lid)
            if not les:
                continue
            for sec in les.grammar_sections:
                for ex in sec.examples:
                    add(ex.voice, ex.ru)
            for v in les.vocabulary:
                add(v.voice, v.word)
                add(v.voice, v.example_ru)
            for dlg in les.dialogues:
                for line in dlg.lines:
                    add(line.voice, line.ru)
            if les.reading_passage:
                for para in les.reading_passage.text_ru.split("\n\n"):
                    add("male", para.strip())
            for ex in les.exercises:
                if ex.type in ("audio_comprehension", "minimal_pair"):
                    add(ex.voice, ex.audio_text_ru)
                elif ex.type == "word_bank":
                    add(ex.voice, ex.translation_ru)
                elif ex.type == "matching_pairs":
                    for p in ex.pairs:
                        if p.audio_ru:
                            add(ex.voice, p.audio_ru)

    if include_roots:
        for r in store.roots_list:
            for d in r.derivations:
                add(d.voice, d.word_ru)
                add(d.voice, d.example_ru)

    return items


async def main() -> int:
    parser = argparse.ArgumentParser(description="Pre-generate neural edge-tts audio files for LingoStudio")
    parser.add_argument("--modules", type=str, default="0,1", help="Comma-separated module IDs (e.g. 0,1)")
    parser.add_argument("--all", action="store_true", help="Pre-generate all modules + roots")
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--engine", choices=["auto", "edge", "piper"], default="auto")
    args = parser.parse_args()

    module_ids = None if args.all else {int(x.strip()) for x in args.modules.split(",") if x.strip()}
    items = collect_items(module_ids, include_roots=args.all)
    print(f"Found {len(items)} unique audio clips to ensure cached (engine={args.engine})...", flush=True)

    sem = asyncio.Semaphore(max(1, args.concurrency))
    cached_count = 0
    generated_count = 0
    failed: list[tuple[str, str, str]] = []

    async def worker(idx: int, voice: str, text: str):
        nonlocal cached_count, generated_count
        async with sem:
            try:
                _, was_cached = await get_or_generate_audio(text, voice=voice, lang="ru", engine=args.engine)
                if was_cached:
                    cached_count += 1
                else:
                    generated_count += 1
                    if args.engine != "piper":
                        await asyncio.sleep(0.2)
                done = cached_count + generated_count + len(failed)
                if done % 50 == 0 or done == len(items):
                    print(f"  Progress: {done}/{len(items)} (generated={generated_count}, cached={cached_count}, failed={len(failed)})", flush=True)
            except Exception as exc:
                failed.append((voice, text[:50], str(exc)))
                if args.engine != "piper":
                    await asyncio.sleep(0.2)

    await asyncio.gather(*(worker(i, v, t) for i, (v, t) in enumerate(items)))
    print(f"Done! Generated={generated_count}, Cached={cached_count}, Failed={len(failed)}")
    if failed:
        for f in failed[:10]:
            print(f"  [FAIL] {f}")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
