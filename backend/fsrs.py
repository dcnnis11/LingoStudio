from __future__ import annotations

"""
FSRS (Free Spaced Repetition Scheduler — FSRS-4.5) implementation.
States:
  0 = New
  1 = Learning
  2 = Review
  3 = Relearning
Ratings:
  1 = Again (Nochmal)
  2 = Hard  (Schwer)
  3 = Good  (Gut)
  4 = Easy  (Leicht)
"""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

# Standard FSRS-4.5 default weights
DEFAULT_W = (
    0.4872, 1.4003, 3.7145, 13.8206,
    5.1618, 1.2298, 0.8975, 0.0310,
    1.6474, 0.1367, 1.0461, 2.1072,
    0.0793, 0.3246, 1.5870, 0.2272,
    2.8755,
)

STATE_NEW = 0
STATE_LEARNING = 1
STATE_REVIEW = 2
STATE_RELEARNING = 3

FACTOR = 19.0 / 81.0
DECAY = -0.5


@dataclass
class CardSnapshot:
    state: int = STATE_NEW
    stability: float = 0.0
    difficulty: float = 0.0
    elapsed_days: int = 0
    scheduled_days: int = 0
    reps: int = 0
    lapses: int = 0
    last_review_at: datetime | None = None


@dataclass
class ScheduleResult:
    state: int
    stability: float
    difficulty: float
    elapsed_days: int
    scheduled_days: int
    reps: int
    lapses: int
    due_at: datetime
    last_review_at: datetime
    interval_label: str


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _init_stability(rating: int, w=DEFAULT_W) -> float:
    return max(w[rating - 1], 0.1)


def _init_difficulty(rating: int, w=DEFAULT_W) -> float:
    return _clamp(w[4] - (rating - 3) * w[5], 1.0, 10.0)


def _next_difficulty(d: float, rating: int, w=DEFAULT_W) -> float:
    next_d = d - w[6] * (rating - 3)
    return _clamp(w[7] * _init_difficulty(3, w) + (1.0 - w[7]) * next_d, 1.0, 10.0)


def _forgetting_curve(elapsed_days: float, stability: float) -> float:
    s = max(stability, 0.1)
    return (1.0 + FACTOR * (elapsed_days / s)) ** DECAY


def _next_interval(stability: float, desired_retention: float = 0.9) -> int:
    s = max(stability, 0.1)
    ivl = (s / FACTOR) * (desired_retention ** (1.0 / DECAY) - 1.0)
    return max(1, int(round(ivl)))


def _next_recall_stability(d: float, s: float, r: float, rating: int, w=DEFAULT_W) -> float:
    hard_penalty = w[15] if rating == 2 else 1.0
    easy_bonus = w[16] if rating == 4 else 1.0
    new_s = s * (
        1.0
        + math.exp(w[8])
        * (11.0 - d)
        * (max(s, 0.1) ** -w[9])
        * (math.exp((1.0 - r) * w[10]) - 1.0)
        * hard_penalty
        * easy_bonus
    )
    return max(new_s, 0.1)


def _next_forget_stability(d: float, s: float, r: float, w=DEFAULT_W) -> float:
    new_s = (
        w[11]
        * (d ** -w[12])
        * ((max(s, 0.1) + 1.0) ** w[13] - 1.0)
        * math.exp((1.0 - r) * w[14])
    )
    return max(min(new_s, max(s, 0.1)), 0.1)


def format_interval_de(delta: timedelta) -> str:
    minutes = int(round(delta.total_seconds() / 60))
    if minutes < 60:
        return f"{max(1, minutes)} Min."
    hours = int(round(minutes / 60))
    if hours < 24:
        return f"{hours} Std."
    days = int(round(delta.total_seconds() / 86400))
    if days == 1:
        return "1 Tag"
    if days < 30:
        return f"{days} Tage"
    months = round(days / 30.0, 1)
    if months < 12:
        m_str = f"{int(months)}" if months.is_integer() else f"{months:.1f}".replace(".", ",")
        return f"{m_str} Mon."
    years = round(days / 365.0, 1)
    y_str = f"{int(years)}" if years.is_integer() else f"{years:.1f}".replace(".", ",")
    return f"{y_str} J."


def schedule(
    card: CardSnapshot,
    rating: int,
    now: datetime | None = None,
    desired_retention: float = 0.9,
) -> ScheduleResult:
    if rating not in (1, 2, 3, 4):
        raise ValueError(f"Invalid FSRS rating: {rating}")

    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    elapsed = 0
    if card.last_review_at is not None:
        last_dt = card.last_review_at
        if last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)
        elapsed = max(0, int((now - last_dt).total_seconds() // 86400))

    reps = card.reps + 1
    lapses = card.lapses

    if card.state == STATE_NEW:
        s = _init_stability(rating)
        d = _init_difficulty(rating)
        if rating == 1:
            state = STATE_LEARNING
            delta = timedelta(minutes=1)
            scheduled = 0
        elif rating == 2:
            state = STATE_LEARNING
            delta = timedelta(minutes=10)
            scheduled = 0
        elif rating == 3:
            state = STATE_REVIEW
            scheduled = _next_interval(s, desired_retention)
            delta = timedelta(days=scheduled)
        else:
            state = STATE_REVIEW
            scheduled = max(4, _next_interval(s, desired_retention))
            delta = timedelta(days=scheduled)
    elif card.state in (STATE_LEARNING, STATE_RELEARNING):
        s = card.stability if card.stability > 0 else _init_stability(rating)
        d = card.difficulty if card.difficulty > 0 else _init_difficulty(rating)
        d = _next_difficulty(d, rating)
        if rating == 1:
            state = card.state
            delta = timedelta(minutes=5)
            scheduled = 0
        elif rating == 2:
            state = card.state
            delta = timedelta(minutes=15)
            scheduled = 0
        elif rating == 3:
            state = STATE_REVIEW
            scheduled = max(1, _next_interval(s, desired_retention))
            delta = timedelta(days=scheduled)
        else:
            state = STATE_REVIEW
            s = max(s * 1.4, _init_stability(4))
            scheduled = max(3, _next_interval(s, desired_retention))
            delta = timedelta(days=scheduled)
    else:
        # STATE_REVIEW
        r = _forgetting_curve(elapsed, card.stability)
        d = _next_difficulty(card.difficulty or 5.0, rating)
        if rating == 1:
            lapses += 1
            s = _next_forget_stability(d, card.stability, r)
            state = STATE_RELEARNING
            delta = timedelta(minutes=10)
            scheduled = 0
        else:
            s = _next_recall_stability(d, card.stability, r, rating)
            scheduled = _next_interval(s, desired_retention)
            if rating == 2:
                scheduled = max(1, min(scheduled, max(1, int(round(card.scheduled_days * 1.2)))))
            elif rating == 3:
                scheduled = max(scheduled, card.scheduled_days + 1 if card.scheduled_days > 0 else 1)
            else:
                scheduled = max(scheduled, card.scheduled_days + 2 if card.scheduled_days > 0 else 4)
            state = STATE_REVIEW
            delta = timedelta(days=scheduled)

    due_at = now + delta
    return ScheduleResult(
        state=state,
        stability=round(s, 4),
        difficulty=round(d, 4),
        elapsed_days=elapsed,
        scheduled_days=scheduled,
        reps=reps,
        lapses=lapses,
        due_at=due_at,
        last_review_at=now,
        interval_label=format_interval_de(delta),
    )


def preview_intervals(card: CardSnapshot, now: datetime | None = None) -> dict[int, str]:
    now = now or datetime.now(timezone.utc)
    return {r: schedule(card, r, now=now).interval_label for r in (1, 2, 3, 4)}


def mastery_label_de(state: int, scheduled_days: int, reps: int) -> str:
    if reps == 0 or state == STATE_NEW:
        return "Neu"
    if state in (STATE_LEARNING, STATE_RELEARNING):
        return "Lernphase"
    if scheduled_days >= 21:
        return "Gemeistert"
    if scheduled_days >= 7:
        return "Gefestigt"
    return "In Übung"
