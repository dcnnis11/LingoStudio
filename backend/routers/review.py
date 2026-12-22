from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.curriculum_loader import get_store
from backend.database import FsrsCard, ReviewLog, get_session
from backend.fsrs import CardSnapshot, mastery_label_de, preview_intervals, schedule
from backend.routers.lessons import _get_or_create_stats, _update_streak_and_xp

router = APIRouter(prefix="/api", tags=["review"])


class ReviewAnswerPayload(BaseModel):
    card_id: int
    rating: int = Field(ge=1, le=4)
    lang: str = "ru"


@router.get("/review")
async def get_review_queue(
    lang: str = Query("ru"),
    limit: int = Query(25, ge=1, le=100),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    now = datetime.now(timezone.utc)

    due_total = (
        await session.execute(
            select(func.count(FsrsCard.id)).where(
                FsrsCard.language_code == lang,
                FsrsCard.due_at <= now,
            )
        )
    ).scalar_one()

    total_cards = (
        await session.execute(
            select(func.count(FsrsCard.id)).where(FsrsCard.language_code == lang)
        )
    ).scalar_one()

    cards = (
        await session.execute(
            select(FsrsCard)
            .where(FsrsCard.language_code == lang, FsrsCard.due_at <= now)
            .order_by(FsrsCard.due_at.asc())
            .limit(limit)
        )
    ).scalars().all()

    items: list[dict[str, Any]] = []
    for c in cards:
        snap = CardSnapshot(
            state=c.state,
            stability=c.stability,
            difficulty=c.difficulty,
            elapsed_days=c.elapsed_days,
            scheduled_days=c.scheduled_days,
            reps=c.reps,
            lapses=c.lapses,
            last_review_at=c.last_review_at,
        )
        intervals = preview_intervals(snap, now=now)
        payload: dict[str, Any] | None = None
        if c.item_type == "vocab":
            indexed = store.vocab_by_id.get(c.item_id)
            if indexed:
                payload = {
                    "vocab": indexed.item.model_dump(),
                    "lesson_id": indexed.lesson_id,
                    "module_id": indexed.module_id,
                    "lesson_title_de": indexed.lesson_title_de,
                }
        elif c.item_type == "exercise":
            ex_info = store.exercises_by_id.get(c.item_id)
            if ex_info:
                lid, ex_dict = ex_info
                payload = {"exercise": ex_dict, "lesson_id": lid}

        if payload is None:
            continue

        items.append({
            "card_id": c.id,
            "item_type": c.item_type,
            "item_id": c.item_id,
            "lesson_id": c.lesson_id,
            "state": c.state,
            "reps": c.reps,
            "lapses": c.lapses,
            "scheduled_days": c.scheduled_days,
            "mastery": mastery_label_de(c.state, c.scheduled_days, c.reps),
            "intervals": {str(k): v for k, v in intervals.items()},
            "payload": payload,
        })

    return {
        "due_total": due_total,
        "total_cards": total_cards,
        "returned": len(items),
        "cards": items,
    }


@router.post("/review/answer")
async def answer_review_card(
    payload: ReviewAnswerPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    card = (
        await session.execute(
            select(FsrsCard).where(
                FsrsCard.id == payload.card_id,
                FsrsCard.language_code == payload.lang,
            )
        )
    ).scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Review card not found")

    now = datetime.now(timezone.utc)
    snap = CardSnapshot(
        state=card.state,
        stability=card.stability,
        difficulty=card.difficulty,
        elapsed_days=card.elapsed_days,
        scheduled_days=card.scheduled_days,
        reps=card.reps,
        lapses=card.lapses,
        last_review_at=card.last_review_at,
    )
    res = schedule(snap, rating=payload.rating, now=now)

    card.state = res.state
    card.stability = res.stability
    card.difficulty = res.difficulty
    card.elapsed_days = res.elapsed_days
    card.scheduled_days = res.scheduled_days
    card.reps = res.reps
    card.lapses = res.lapses
    card.due_at = res.due_at
    card.last_review_at = res.last_review_at

    session.add(
        ReviewLog(
            language_code=payload.lang,
            card_id=card.id,
            rating=payload.rating,
            reviewed_at=now,
            elapsed_days=res.elapsed_days,
            scheduled_days=res.scheduled_days,
        )
    )

    stats = await _get_or_create_stats(session, payload.lang)
    xp_gain = 5 if payload.rating >= 2 else 2
    _update_streak_and_xp(stats, xp_gain)
    await session.commit()

    return {
        "card_id": card.id,
        "rating": payload.rating,
        "next_interval": res.interval_label,
        "scheduled_days": res.scheduled_days,
        "due_at": res.due_at.isoformat(),
        "mastery": mastery_label_de(res.state, res.scheduled_days, res.reps),
        "xp_gained": xp_gain,
        "total_xp": stats.total_xp,
    }
