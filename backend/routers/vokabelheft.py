from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.curriculum_loader import get_store
from backend.database import (
    CustomVocabEntry,
    FsrsCard,
    VokabelheftEntry,
    get_session,
)
from backend.fsrs import mastery_label_de
from backend.language_adapter import get_adapter
from backend.obsidian_exporter import export_vokabelheft_md

router = APIRouter(prefix="/api", tags=["vokabelheft"])


class UnlockWordPayload(BaseModel):
    vocab_id: str | None = None
    word: str | None = None
    source: str = "reading"
    bookmarked: bool = False
    lang: str = "ru"


class UpdateVocabPayload(BaseModel):
    bookmarked: bool | None = None
    user_note: str | None = None
    lang: str = "ru"


@router.get("/lookup")
async def lookup_word(
    word: str = Query(..., min_length=1),
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    indexed = store.lookup_word(word)
    if indexed is None:
        return {"found": False, "query": word}

    entry = (
        await session.execute(
            select(VokabelheftEntry).where(
                VokabelheftEntry.language_code == lang,
                VokabelheftEntry.vocab_id == indexed.item.id,
            )
        )
    ).scalar_one_or_none()

    return {
        "found": True,
        "query": word,
        "lesson_id": indexed.lesson_id,
        "module_id": indexed.module_id,
        "lesson_title_de": indexed.lesson_title_de,
        "in_vokabelheft": entry is not None,
        "bookmarked": entry.bookmarked if entry else False,
        "vocab": indexed.item.model_dump(),
    }


@router.get("/vokabelheft")
async def get_vokabelheft(
    lang: str = Query("ru"),
    q: str = Query(""),
    module_id: int | None = Query(None),
    pos: str | None = Query(None),
    gender: str | None = Query(None),
    aspect: str | None = Query(None),
    mastery: str | None = Query(None),
    bookmarked: bool | None = Query(None),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    adapter = get_adapter(lang)

    stmt = select(VokabelheftEntry).where(VokabelheftEntry.language_code == lang)
    if module_id is not None:
        stmt = stmt.where(VokabelheftEntry.module_id == module_id)
    if bookmarked is True:
        stmt = stmt.where(VokabelheftEntry.bookmarked.is_(True))
    entries = (await session.execute(stmt.order_by(VokabelheftEntry.module_id, VokabelheftEntry.lesson_id, VokabelheftEntry.id))).scalars().all()

    cards = (
        await session.execute(
            select(FsrsCard).where(
                FsrsCard.language_code == lang,
                FsrsCard.item_type == "vocab",
            )
        )
    ).scalars().all()
    cards_by_vid = {c.item_id: c for c in cards}

    q_norm = adapter.normalize_search_key(q) if q.strip() else ""

    items: list[dict[str, Any]] = []
    for e in entries:
        indexed = store.vocab_by_id.get(e.vocab_id)
        if indexed is None:
            continue
        v = indexed.item
        card = cards_by_vid.get(e.vocab_id)
        m_label = mastery_label_de(card.state, card.scheduled_days, card.reps) if card else "Neu"

        if pos and v.pos != pos:
            continue
        if gender and (v.grammar.gender != gender):
            continue
        if aspect and (v.grammar.aspect != aspect):
            continue
        if mastery and m_label != mastery:
            continue

        if q_norm:
            haystack = " ".join([
                adapter.normalize_search_key(v.word),
                adapter.normalize_search_key(v.plain),
                v.transliteration.lower(),
                indexed.translit_alt.lower(),
                v.german.lower(),
                (e.user_note or "").lower(),
            ])
            if q_norm not in haystack:
                continue

        items.append({
            "vocab_id": v.id,
            "module_id": e.module_id,
            "lesson_id": e.lesson_id,
            "lesson_title_de": indexed.lesson_title_de,
            "source": e.source,
            "bookmarked": e.bookmarked,
            "user_note": e.user_note,
            "unlocked_at": e.unlocked_at.isoformat() if e.unlocked_at else None,
            "mastery": m_label,
            "fsrs": {
                "state": card.state if card else 0,
                "reps": card.reps if card else 0,
                "lapses": card.lapses if card else 0,
                "scheduled_days": card.scheduled_days if card else 0,
                "due_at": card.due_at.isoformat() if card and card.due_at else None,
            },
            "vocab": v.model_dump(),
        })

    custom_entries = (
        await session.execute(
            select(CustomVocabEntry)
            .where(CustomVocabEntry.language_code == lang)
            .order_by(CustomVocabEntry.created_at.desc())
        )
    ).scalars().all()
    custom_out = []
    for cv in custom_entries:
        if q_norm:
            hay = " ".join([adapter.normalize_search_key(cv.word), cv.german.lower(), (cv.user_note or "").lower()])
            if q_norm not in hay:
                continue
        custom_out.append({
            "id": cv.id,
            "word": cv.word,
            "plain": cv.plain,
            "german": cv.german,
            "pos": cv.pos,
            "grammar_note": cv.grammar_note,
            "user_note": cv.user_note,
        })

    return {
        "total_unlocked": len(entries),
        "filtered_count": len(items),
        "items": items,
        "custom_items": custom_out,
    }


@router.post("/vokabelheft/unlock")
async def unlock_vocab_word(
    payload: UnlockWordPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(payload.lang)
    indexed = None
    if payload.vocab_id:
        indexed = store.vocab_by_id.get(payload.vocab_id)
    elif payload.word:
        indexed = store.lookup_word(payload.word)

    if indexed is None:
        raise HTTPException(status_code=404, detail="Vocabulary item not found in curriculum")

    existing = (
        await session.execute(
            select(VokabelheftEntry).where(
                VokabelheftEntry.language_code == payload.lang,
                VokabelheftEntry.vocab_id == indexed.item.id,
            )
        )
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if existing is None:
        existing = VokabelheftEntry(
            language_code=payload.lang,
            vocab_id=indexed.item.id,
            module_id=indexed.module_id,
            lesson_id=indexed.lesson_id,
            source=payload.source,
            bookmarked=payload.bookmarked,
        )
        session.add(existing)
    elif payload.bookmarked:
        existing.bookmarked = True

    card = (
        await session.execute(
            select(FsrsCard).where(
                FsrsCard.language_code == payload.lang,
                FsrsCard.item_type == "vocab",
                FsrsCard.item_id == indexed.item.id,
            )
        )
    ).scalar_one_or_none()
    if card is None:
        session.add(
            FsrsCard(
                language_code=payload.lang,
                item_type="vocab",
                item_id=indexed.item.id,
                lesson_id=indexed.lesson_id,
                due_at=now,
            )
        )

    await session.commit()
    try:
        await export_vokabelheft_md(session, lang=payload.lang)
    except Exception:
        pass

    return {
        "vocab_id": indexed.item.id,
        "word": indexed.item.word,
        "bookmarked": existing.bookmarked,
        "status": "unlocked",
    }


@router.patch("/vokabelheft/{vocab_id}")
async def update_vocab_entry(
    vocab_id: str,
    payload: UpdateVocabPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    entry = (
        await session.execute(
            select(VokabelheftEntry).where(
                VokabelheftEntry.language_code == payload.lang,
                VokabelheftEntry.vocab_id == vocab_id,
            )
        )
    ).scalar_one_or_none()
    if entry is None:
        raise HTTPException(status_code=404, detail="Vocabulary entry not unlocked")

    if payload.bookmarked is not None:
        entry.bookmarked = payload.bookmarked
    if payload.user_note is not None:
        entry.user_note = payload.user_note
    await session.commit()

    try:
        await export_vokabelheft_md(session, lang=payload.lang)
    except Exception:
        pass

    return {
        "vocab_id": vocab_id,
        "bookmarked": entry.bookmarked,
        "user_note": entry.user_note,
    }
