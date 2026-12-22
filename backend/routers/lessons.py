from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.curriculum_loader import get_store
from backend.database import (
    FsrsCard,
    LessonNote,
    LessonProgress,
    UserStats,
    VokabelheftEntry,
    get_session,
)
from backend.obsidian_exporter import export_vokabelheft_md

router = APIRouter(prefix="/api", tags=["lessons"])


async def _get_or_create_stats(session: AsyncSession, lang: str) -> UserStats:
    stats = (
        await session.execute(select(UserStats).where(UserStats.language_code == lang))
    ).scalar_one_or_none()
    if stats is None:
        stats = UserStats(language_code=lang)
        session.add(stats)
        await session.flush()
    return stats


def _update_streak_and_xp(stats: UserStats, xp_add: int) -> None:
    today = date.today()
    today_str = today.isoformat()
    if stats.last_study_date != today_str:
        yesterday_str = (today - timedelta(days=1)).isoformat()
        if stats.last_study_date == yesterday_str:
            stats.current_streak += 1
        else:
            stats.current_streak = 1
        stats.last_study_date = today_str
        stats.longest_streak = max(stats.longest_streak, stats.current_streak)
    stats.total_xp += xp_add


class ExerciseResultPayload(BaseModel):
    exercise_id: str
    correct: bool
    lang: str = "ru"


class CompleteLessonPayload(BaseModel):
    score_pct: int = Field(ge=0, le=100, default=100)
    exercises_completed: int = Field(ge=0, default=0)
    lang: str = "ru"


class LessonNotePayload(BaseModel):
    user_note: str
    lang: str = "ru"


class SettingsPayload(BaseModel):
    free_access_mode: bool | None = None
    lang: str = "ru"


@router.get("/stats")
async def get_stats(
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    stats = await _get_or_create_stats(session, lang)
    await session.commit()

    completed_lessons = (
        await session.execute(
            select(func.count(LessonProgress.id)).where(
                LessonProgress.language_code == lang,
                LessonProgress.status == "completed",
            )
        )
    ).scalar_one()

    unlocked_vocab = (
        await session.execute(
            select(func.count(VokabelheftEntry.id)).where(
                VokabelheftEntry.language_code == lang,
            )
        )
    ).scalar_one()

    now = datetime.now(timezone.utc)
    due_cards = (
        await session.execute(
            select(func.count(FsrsCard.id)).where(
                FsrsCard.language_code == lang,
                FsrsCard.due_at <= now,
            )
        )
    ).scalar_one()

    total_lessons = len(store.lessons_by_id)
    total_unique_vocab = len({v.item.plain.lower() for v in store.vocab_by_id.values()})

    return {
        "language_code": lang,
        "total_xp": stats.total_xp,
        "current_streak": stats.current_streak,
        "longest_streak": stats.longest_streak,
        "last_study_date": stats.last_study_date,
        "free_access_mode": stats.free_access_mode,
        "completed_lessons": completed_lessons,
        "total_lessons": total_lessons,
        "unlocked_vocab": unlocked_vocab,
        "total_unique_vocab": total_unique_vocab,
        "due_reviews": due_cards,
    }


@router.patch("/settings")
async def update_settings(
    payload: SettingsPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    stats = await _get_or_create_stats(session, payload.lang)
    if payload.free_access_mode is not None:
        stats.free_access_mode = payload.free_access_mode
    await session.commit()
    return {"free_access_mode": stats.free_access_mode}


@router.get("/modules")
async def list_modules(
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    stats = await _get_or_create_stats(session, lang)
    await session.commit()

    progress_rows = (
        await session.execute(select(LessonProgress).where(LessonProgress.language_code == lang))
    ).scalars().all()
    prog_by_id = {p.lesson_id: p for p in progress_rows}

    now = datetime.now(timezone.utc)
    due_reviews = (
        await session.execute(
            select(func.count(FsrsCard.id)).where(
                FsrsCard.language_code == lang,
                FsrsCard.due_at <= now,
            )
        )
    ).scalar_one()

    modules_out = []
    for mod_id in sorted(store.modules_by_id):
        mod = store.modules_by_id[mod_id]
        lessons_out = []
        completed_in_mod = 0
        for lid in mod.lesson_ids:
            les = store.lessons_by_id.get(lid)
            if not les:
                continue
            p = prog_by_id.get(lid)
            raw_status = p.status if p else ("available" if lid == 1 else "locked")
            if raw_status == "completed":
                completed_in_mod += 1
            effective_unlocked = raw_status in ("available", "in_progress", "completed") or stats.free_access_mode
            lessons_out.append({
                "id": les.id,
                "module_id": les.module_id,
                "title_de": les.title_de,
                "title_ru": les.title_ru,
                "subtitle_de": les.subtitle_de,
                "level": les.level,
                "estimated_minutes": les.estimated_minutes,
                "xp_reward": les.xp_reward,
                "vocab_count": len(les.vocabulary),
                "exercise_count": len(les.exercises),
                "has_reading": les.reading_passage is not None,
                "status": raw_status,
                "unlocked": effective_unlocked,
                "score_pct": p.score_pct if p else 0,
            })

        modules_out.append({
            "id": mod.id,
            "slug": mod.slug,
            "title_de": mod.title_de,
            "title_ru": mod.title_ru,
            "level": mod.level,
            "summary_de": mod.summary_de,
            "learning_goals": mod.learning_goals,
            "completed_lessons": completed_in_mod,
            "total_lessons": len(lessons_out),
            "reading_essay_title_de": mod.reading_essay.title_de,
            "lessons": lessons_out,
        })

    return {
        "language_code": lang,
        "meta": store.meta.model_dump() if store.meta else None,
        "stats": {
            "total_xp": stats.total_xp,
            "current_streak": stats.current_streak,
            "longest_streak": stats.longest_streak,
            "free_access_mode": stats.free_access_mode,
            "due_reviews": due_reviews,
        },
        "modules": modules_out,
    }


@router.get("/modules/{module_id}")
async def get_module_detail(
    module_id: int,
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    mod = store.modules_by_id.get(module_id)
    if mod is None:
        raise HTTPException(status_code=404, detail=f"Module {module_id} not found")

    stats = await _get_or_create_stats(session, lang)
    await session.commit()

    progress_rows = (
        await session.execute(select(LessonProgress).where(LessonProgress.language_code == lang))
    ).scalars().all()
    prog_by_id = {p.lesson_id: p for p in progress_rows}

    lessons_out = []
    for lid in mod.lesson_ids:
        les = store.lessons_by_id.get(lid)
        if not les:
            continue
        p = prog_by_id.get(lid)
        raw_status = p.status if p else ("available" if lid == 1 else "locked")
        lessons_out.append({
            "id": les.id,
            "title_de": les.title_de,
            "title_ru": les.title_ru,
            "subtitle_de": les.subtitle_de,
            "level": les.level,
            "estimated_minutes": les.estimated_minutes,
            "xp_reward": les.xp_reward,
            "vocab_count": len(les.vocabulary),
            "exercise_count": len(les.exercises),
            "status": raw_status,
            "unlocked": raw_status in ("available", "in_progress", "completed") or stats.free_access_mode,
            "score_pct": p.score_pct if p else 0,
        })

    data = mod.model_dump()
    data["lessons"] = lessons_out
    return data


@router.get("/lessons/{lesson_id}")
async def get_lesson_detail(
    lesson_id: int,
    lang: str = Query("ru"),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(lang)
    lesson = store.lessons_by_id.get(lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail=f"Lesson {lesson_id} not found")

    prog = (
        await session.execute(
            select(LessonProgress).where(
                LessonProgress.language_code == lang,
                LessonProgress.lesson_id == lesson_id,
            )
        )
    ).scalar_one_or_none()

    note = (
        await session.execute(
            select(LessonNote).where(
                LessonNote.language_code == lang,
                LessonNote.lesson_id == lesson_id,
            )
        )
    ).scalar_one_or_none()

    unlocked_rows = (
        await session.execute(
            select(VokabelheftEntry.vocab_id).where(
                VokabelheftEntry.language_code == lang,
                VokabelheftEntry.lesson_id == lesson_id,
            )
        )
    ).scalars().all()

    data = lesson.model_dump()
    data["progress"] = {
        "status": prog.status if prog else ("available" if lesson_id == 1 else "locked"),
        "score_pct": prog.score_pct if prog else 0,
        "xp_earned": prog.xp_earned if prog else 0,
        "exercises_completed": prog.exercises_completed if prog else 0,
    }
    data["user_note"] = note.user_note if note else ""
    data["unlocked_vocab_ids"] = list(unlocked_rows)
    return data


@router.put("/lessons/{lesson_id}/note")
async def save_lesson_note(
    lesson_id: int,
    payload: LessonNotePayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    existing = (
        await session.execute(
            select(LessonNote).where(
                LessonNote.language_code == payload.lang,
                LessonNote.lesson_id == lesson_id,
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        session.add(LessonNote(language_code=payload.lang, lesson_id=lesson_id, user_note=payload.user_note))
    else:
        existing.user_note = payload.user_note
    await session.commit()
    return {"lesson_id": lesson_id, "user_note": payload.user_note}


@router.post("/lessons/{lesson_id}/exercise-result")
async def record_exercise_result(
    lesson_id: int,
    payload: ExerciseResultPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    store = get_store(payload.lang)
    ex_info = store.exercises_by_id.get(payload.exercise_id)
    if ex_info is None:
        raise HTTPException(status_code=404, detail=f"Exercise {payload.exercise_id} not found")

    _, ex_data = ex_info
    enrolled_for_review = False

    # Automatically enroll missed exercises into FSRS queue so grammar/listening gaps get reviewed
    if not payload.correct and ex_data["type"] in (
        "grammar_cloze",
        "word_bank",
        "audio_comprehension",
        "minimal_pair",
    ):
        existing_card = (
            await session.execute(
                select(FsrsCard).where(
                    FsrsCard.language_code == payload.lang,
                    FsrsCard.item_type == "exercise",
                    FsrsCard.item_id == payload.exercise_id,
                )
            )
        ).scalar_one_or_none()
        now = datetime.now(timezone.utc)
        if existing_card is None:
            session.add(
                FsrsCard(
                    language_code=payload.lang,
                    item_type="exercise",
                    item_id=payload.exercise_id,
                    lesson_id=lesson_id,
                    due_at=now,
                )
            )
        else:
            existing_card.due_at = now
            existing_card.state = 3  # Relearning
        enrolled_for_review = True

    # Ensure lesson progress marked in_progress if currently available
    prog = (
        await session.execute(
            select(LessonProgress).where(
                LessonProgress.language_code == payload.lang,
                LessonProgress.lesson_id == lesson_id,
            )
        )
    ).scalar_one_or_none()
    if prog is None:
        prog = LessonProgress(
            language_code=payload.lang,
            lesson_id=lesson_id,
            status="in_progress",
            exercises_completed=1,
        )
        session.add(prog)
    else:
        if prog.status in ("locked", "available"):
            prog.status = "in_progress"
        prog.exercises_completed += 1

    await session.commit()
    return {
        "exercise_id": payload.exercise_id,
        "correct": payload.correct,
        "enrolled_for_review": enrolled_for_review,
    }


@router.post("/lessons/{lesson_id}/complete")
async def complete_lesson(
    lesson_id: int,
    payload: CompleteLessonPayload,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    lang = payload.lang
    store = get_store(lang)
    lesson = store.lessons_by_id.get(lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail=f"Lesson {lesson_id} not found")

    now = datetime.now(timezone.utc)
    prog = (
        await session.execute(
            select(LessonProgress).where(
                LessonProgress.language_code == lang,
                LessonProgress.lesson_id == lesson_id,
            )
        )
    ).scalar_one_or_none()

    first_completion = prog is None or prog.status != "completed"
    xp_awarded = lesson.xp_reward if first_completion else max(20, lesson.xp_reward // 4)

    if prog is None:
        prog = LessonProgress(
            language_code=lang,
            lesson_id=lesson_id,
            status="completed",
            score_pct=payload.score_pct,
            xp_earned=xp_awarded,
            exercises_completed=max(payload.exercises_completed, len(lesson.exercises)),
            completed_at=now,
        )
        session.add(prog)
    else:
        prog.status = "completed"
        prog.score_pct = max(prog.score_pct, payload.score_pct)
        prog.xp_earned += xp_awarded
        prog.exercises_completed = max(prog.exercises_completed, payload.exercises_completed)
        prog.completed_at = now

    # Unlock next lesson if it exists
    next_lesson_id = lesson_id + 1
    next_unlocked = False
    if next_lesson_id in store.lessons_by_id:
        next_prog = (
            await session.execute(
                select(LessonProgress).where(
                    LessonProgress.language_code == lang,
                    LessonProgress.lesson_id == next_lesson_id,
                )
            )
        ).scalar_one_or_none()
        if next_prog is None:
            session.add(LessonProgress(language_code=lang, lesson_id=next_lesson_id, status="available"))
            next_unlocked = True
        elif next_prog.status == "locked":
            next_prog.status = "available"
            next_unlocked = True

    # Auto-unlock ALL vocabulary from this lesson into Vokabelheft & enroll in FSRS
    newly_unlocked_vocab: list[dict[str, Any]] = []
    existing_vids = set(
        (
            await session.execute(
                select(VokabelheftEntry.vocab_id).where(
                    VokabelheftEntry.language_code == lang,
                    VokabelheftEntry.lesson_id == lesson_id,
                )
            )
        ).scalars().all()
    )
    existing_cards = set(
        (
            await session.execute(
                select(FsrsCard.item_id).where(
                    FsrsCard.language_code == lang,
                    FsrsCard.item_type == "vocab",
                    FsrsCard.lesson_id == lesson_id,
                )
            )
        ).scalars().all()
    )

    for v in lesson.vocabulary:
        if v.id not in existing_vids:
            session.add(
                VokabelheftEntry(
                    language_code=lang,
                    vocab_id=v.id,
                    module_id=lesson.module_id,
                    lesson_id=lesson.id,
                    source="lesson",
                )
            )
            newly_unlocked_vocab.append({"id": v.id, "word": v.word, "german": v.german, "pos": v.pos})
        if v.id not in existing_cards:
            session.add(
                FsrsCard(
                    language_code=lang,
                    item_type="vocab",
                    item_id=v.id,
                    lesson_id=lesson.id,
                    due_at=now,
                )
            )

    stats = await _get_or_create_stats(session, lang)
    _update_streak_and_xp(stats, xp_awarded)
    await session.commit()

    # Live Obsidian Vokabelheft sync hook
    obsidian_synced = False
    try:
        await export_vokabelheft_md(session, lang=lang)
        obsidian_synced = True
    except Exception:
        obsidian_synced = False

    return {
        "lesson_id": lesson_id,
        "xp_awarded": xp_awarded,
        "total_xp": stats.total_xp,
        "current_streak": stats.current_streak,
        "next_lesson_id": next_lesson_id if next_lesson_id in store.lessons_by_id else None,
        "next_unlocked": next_unlocked,
        "newly_unlocked_vocab_count": len(newly_unlocked_vocab),
        "newly_unlocked_vocab": newly_unlocked_vocab[:20],
        "obsidian_synced": obsidian_synced,
    }
