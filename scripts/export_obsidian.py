#!/usr/bin/env python3
from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.curriculum_loader import load_curriculum
from backend.database import AsyncSessionLocal, init_db
from backend.obsidian_exporter import export_all_obsidian


async def main() -> int:
    sync_first = "--no-sync" not in sys.argv
    await init_db()
    load_curriculum("ru", force=True)
    async with AsyncSessionLocal() as session:
        result = await export_all_obsidian(session, lang="ru", sync_first=sync_first)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
