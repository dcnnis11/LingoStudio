from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from backend.curriculum_loader import get_store
from backend.database import get_session
from backend.obsidian_exporter import export_all_obsidian
from backend.tts_service import get_or_generate_audio

router = APIRouter(prefix="/api", tags=["reference-media-obsidian"])


@router.get("/grammar")
async def list_grammar_chapters(lang: str = Query("ru")) -> dict[str, Any]:
    store = get_store(lang)
    return {
        "language_code": lang,
        "chapters": [ch.model_dump() for ch in store.grammar_list],
    }


@router.get("/grammar/{slug}")
async def get_grammar_chapter(slug: str, lang: str = Query("ru")) -> dict[str, Any]:
    store = get_store(lang)
    ch = store.grammar_by_slug.get(slug)
    if ch is None:
        raise HTTPException(status_code=404, detail=f"Grammar chapter {slug!r} not found")
    return ch.model_dump()


@router.get("/roots")
async def list_roots(lang: str = Query("ru")) -> dict[str, Any]:
    store = get_store(lang)
    return {
        "language_code": lang,
        "roots": [r.model_dump() for r in store.roots_list],
    }


class TtsRequest(BaseModel):
    text: str
    voice: str = "female"
    lang: str = "ru"


@router.get("/tts")
async def tts_get(
    text: str = Query(..., min_length=1),
    voice: str = Query("female"),
    lang: str = Query("ru"),
):
    try:
        audio_path, cached = await get_or_generate_audio(text=text, voice=voice, lang=lang)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"TTS error: {exc}")

    return FileResponse(
        path=audio_path,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-TTS-Cache": "HIT" if cached else "MISS",
        },
    )


@router.post("/tts")
async def tts_post(payload: TtsRequest):
    try:
        audio_path, cached = await get_or_generate_audio(
            text=payload.text,
            voice=payload.voice,
            lang=payload.lang,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"TTS error: {exc}")

    return FileResponse(
        path=audio_path,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-TTS-Cache": "HIT" if cached else "MISS",
        },
    )


@router.post("/obsidian/export")
async def trigger_obsidian_export(
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    try:
        res = await export_all_obsidian(session, lang=lang, sync_first=False)
        return {"ok": True, **res}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Obsidian export failed: {exc}")


@router.post("/obsidian/sync")
async def trigger_obsidian_sync(
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    try:
        res = await export_all_obsidian(session, lang=lang, sync_first=True)
        return {"ok": True, **res}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Obsidian sync failed: {exc}")
