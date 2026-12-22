#!/usr/bin/env python3
"""End-to-end backend API verification against an isolated temp DB and temp Obsidian dir."""
from __future__ import annotations

import asyncio
import json
import sys
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="lingo_test_") as tmp:
        tmp_path = Path(tmp)
        tmp_db = tmp_path / "test.db"
        tmp_vault = tmp_path / "vault_ru"
        tmp_vault.mkdir(parents=True, exist_ok=True)

        # Monkeypatch DB path and Obsidian vault before importing app
        import backend.config as cfg
        import backend.database as db
        import backend.language_adapter as la
        from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
        from sqlalchemy import event

        cfg.settings.db_path = tmp_db
        cfg.settings.obsidian_vault_ru = tmp_vault
        la.get_adapter("ru").obsidian_export_dir = tmp_vault

        test_engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_db}", future=True)

        @event.listens_for(test_engine.sync_engine, "connect")
        def _pragma(conn, _):
            cur = conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.close()

        db.engine = test_engine
        db.AsyncSessionLocal = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

        from backend.main import app

        with TestClient(app) as client:
            # 1. Health
            r = client.get("/api/health")
            assert r.status_code == 200, r.text
            print("[OK] GET /api/health")

            # 2. Modules
            r = client.get("/api/modules?lang=ru")
            assert r.status_code == 200, r.text
            mods = r.json()["modules"]
            assert len(mods) == 10, f"Expected 10 modules, got {len(mods)}"
            total_lessons = sum(len(m["lessons"]) for m in mods)
            assert total_lessons == 42, f"Expected 42 lessons, got {total_lessons}"
            print(f"[OK] GET /api/modules -> 10 modules, {total_lessons} lessons")

            # 3. Lesson 1 detail
            r = client.get("/api/lessons/1?lang=ru")
            assert r.status_code == 200, r.text
            l1 = r.json()
            assert len(l1["vocabulary"]) >= 30
            assert len(l1["exercises"]) >= 12
            print(f"[OK] GET /api/lessons/1 -> {len(l1['vocabulary'])} vocab, {len(l1['exercises'])} exercises")

            # 4. Record a wrong grammar/audio exercise -> enrolls into FSRS
            ex_for_fail = next(
                (e for e in l1["exercises"] if e["type"] in ("grammar_cloze", "word_bank", "audio_comprehension", "minimal_pair")),
                l1["exercises"][0],
            )
            r = client.post(
                "/api/lessons/1/exercise-result",
                json={"exercise_id": ex_for_fail["id"], "correct": False, "lang": "ru"},
            )
            assert r.status_code == 200, r.text
            assert r.json()["enrolled_for_review"] is True
            print(f"[OK] POST /api/lessons/1/exercise-result (wrong -> enrolled {ex_for_fail['id']} in FSRS)")

            # 5. Complete lesson 1 -> auto-unlocks vocab + next lesson + updates Vokabelheft.md
            r = client.post("/api/lessons/1/complete", json={"score_pct": 92, "exercises_completed": len(l1["exercises"]), "lang": "ru"})
            assert r.status_code == 200, r.text
            comp = r.json()
            assert comp["newly_unlocked_vocab_count"] == len(l1["vocabulary"])
            assert comp["next_unlocked"] is True
            assert comp["obsidian_synced"] is True
            assert (tmp_vault / "Vokabelheft.md").exists()
            vh_md = (tmp_vault / "Vokabelheft.md").read_text(encoding="utf-8")
            assert l1["vocabulary"][0]["id"] in vh_md
            print(f"[OK] POST /api/lessons/1/complete -> unlocked {comp['newly_unlocked_vocab_count']} vocab & synced Vokabelheft.md")

            # 6. Vokabelheft query & search (Latin transliteration + German)
            sample_v = l1["vocabulary"][0]
            r = client.get("/api/vokabelheft?lang=ru")
            assert r.status_code == 200 and r.json()["total_unlocked"] == len(l1["vocabulary"])
            r_translit = client.get(f"/api/vokabelheft?lang=ru&q={sample_v['transliteration'][:4]}")
            assert r_translit.status_code == 200 and r_translit.json()["filtered_count"] >= 1
            print(f"[OK] GET /api/vokabelheft (total={r.json()['total_unlocked']}, search='{sample_v['transliteration'][:4]}' -> {r_translit.json()['filtered_count']} hits)")

            # 7. Lookup endpoint
            r = client.get(f"/api/lookup?word={sample_v['plain']}&lang=ru")
            assert r.status_code == 200 and r.json()["found"] is True
            print(f"[OK] GET /api/lookup -> found {sample_v['word']}")

            # 8. FSRS Review queue & answer
            r = client.get("/api/review?lang=ru&limit=10")
            assert r.status_code == 200 and r.json()["due_total"] >= len(l1["vocabulary"])
            card = r.json()["cards"][0]
            r_ans = client.post("/api/review/answer", json={"card_id": card["card_id"], "rating": 3, "lang": "ru"})
            assert r_ans.status_code == 200 and r_ans.json()["scheduled_days"] >= 1
            print(f"[OK] GET /api/review & POST /api/review/answer -> next interval '{r_ans.json()['next_interval']}'")

            # 9. Grammar & Roots
            r_g = client.get("/api/grammar?lang=ru")
            assert r_g.status_code == 200 and len(r_g.json()["chapters"]) == 11
            r_r = client.get("/api/roots?lang=ru")
            assert r_r.status_code == 200 and len(r_r.json()["roots"]) >= 20
            print(f"[OK] GET /api/grammar (11 chapters) & GET /api/roots ({len(r_r.json()['roots'])} roots)")

            # 10. Full Obsidian bi-directional sync test
            r_obs = client.post("/api/obsidian/export?lang=ru")
            assert r_obs.status_code == 200
            obs = r_obs.json()
            assert obs["grammar_files"] == 11
            assert obs["lesson_files"] == 42
            assert obs["essay_files"] == 10
            # Simulate user note written in Obsidian Lesson 1 file
            l1_md = next((tmp_vault / "02_Lektionen").glob("L01_*.md"))
            txt = l1_md.read_text(encoding="utf-8")
            txt = txt.replace(
                "<!-- Eigene Notizen hier eintragen — bleiben beim Sync erhalten -->",
                "Meine Test-Eselsbrücke aus Obsidian!",
            )
            l1_md.write_text(txt, encoding="utf-8")
            # Simulate custom vocab added in Vokabelheft.md
            vh_txt = (tmp_vault / "Vokabelheft.md").read_text(encoding="utf-8")
            vh_txt = vh_txt.replace(
                "<!-- CUSTOM_VOCAB_END -->",
                "| молоде́ц | Prachtkerl / gut gemacht | phrase | ugs. | oft im Alltag |\n<!-- CUSTOM_VOCAB_END -->",
            )
            (tmp_vault / "Vokabelheft.md").write_text(vh_txt, encoding="utf-8")
            r_sync = client.post("/api/obsidian/sync?lang=ru")
            assert r_sync.status_code == 200
            sync_info = r_sync.json()["sync_imported"]
            assert sync_info["lesson_notes_imported"] >= 1
            assert sync_info["custom_vocab_imported"] >= 1
            r_l1_after = client.get("/api/lessons/1?lang=ru")
            assert "Test-Eselsbrücke" in r_l1_after.json()["user_note"]
            r_vh_after = client.get("/api/vokabelheft?lang=ru")
            assert any(cv["plain"] == "молодец" for cv in r_vh_after.json()["custom_items"])
            print(f"[OK] POST /api/obsidian/sync (bi-directional note & custom vocab import verified!)")

            # 11. TTS endpoint (cached + on-demand)
            r_tts = client.get("/api/tts?text=молоко́&voice=female&lang=ru")
            assert r_tts.status_code == 200
            assert r_tts.headers["content-type"].startswith("audio/mpeg")
            assert len(r_tts.content) > 1000
            print(f"[OK] GET /api/tts -> {len(r_tts.content)} bytes (cache={r_tts.headers.get('x-tts-cache')})")

        asyncio.run(test_engine.dispose())

    print("\nALL 11 E2E BACKEND API CHECKS PASSED!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
