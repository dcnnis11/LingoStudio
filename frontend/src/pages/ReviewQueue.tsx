import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { AudioComprehension } from '../components/exercises/AudioComprehension';
import { GrammarCloze } from '../components/exercises/GrammarCloze';
import { MinimalPairDrill } from '../components/exercises/MinimalPairDrill';
import { WordBankAssembly } from '../components/exercises/WordBankAssembly';
import { GrammarBadges } from '../components/GrammarBadges';
import { useSettings } from '../context/SettingsContext';
import type { ReviewCard } from '../types';

export const ReviewQueue: React.FC = () => {
  const { formatRu, refreshStats, showToast } = useSettings();
  const [cards, setCards] = useState<ReviewCard[]>([]);
  const [dueTotal, setDueTotal] = useState(0);
  const [totalCards, setTotalCards] = useState(0);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await api.getReviewQueue(30);
      setCards(res.cards);
      setDueTotal(res.due_total);
      setTotalCards(res.total_cards);
      setRevealed(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const current = cards[0];

  const submitRating = async (rating: 1 | 2 | 3 | 4) => {
    if (!current || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.answerReview(current.card_id, rating);
      setReviewedCount((c) => c + 1);
      setCards((prev) => prev.slice(1));
      setDueTotal((d) => Math.max(0, d - 1));
      setRevealed(false);
      await refreshStats();
      showToast(`Nächste Wiederholung in ${res.next_interval}`);
    } catch {
      showToast('Bewertung konnte nicht gespeichert werden');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-80 editorial-card animate-pulse" />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-xs uppercase tracking-wider font-semibold text-[var(--accent)] flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>FSRS Spaced Repetition</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Tägliche Wiederholung</h1>
        </div>
        <div className="flex gap-3 text-xs text-[var(--text-muted)]">
          <span>
            Fällig: <strong className="text-[var(--text-primary)]">{dueTotal}</strong>
          </span>
          <span>
            Gesamt im Deck: <strong className="text-[var(--text-primary)]">{totalCards}</strong>
          </span>
          <span>
            Heute erledigt: <strong className="text-[var(--sage)]">{reviewedCount}</strong>
          </span>
        </div>
      </header>

      {!current ? (
        <div className="editorial-card p-8 lg:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center mx-auto">
            {totalCards > 0 ? <CheckCircle2 className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-bold">
            {totalCards > 0 ? 'Alles für heute erledigt!' : 'Noch keine Karten im FSRS-Deck'}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
            {totalCards > 0
              ? 'Alle fälligen Vokabeln und Grammatikaufgaben wurden geplant. Komm später wieder oder lerne eine neue Lektion.'
              : 'Schließe deine erste Lektion ab (oder speichere ein Wort beim Lesen), damit FSRS automatisch deinen persönlichen Wiederholungsplan aufbaut.'}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition"
            >
              Zum Lernpfad
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="editorial-card p-6 lg:p-8 space-y-5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {current.item_type === 'vocab' ? 'Vokabel (i+1 Kontext)' : 'Grammatik-Wiederholung'}
              </span>
              <span>
                Status: <strong className="text-[var(--text-primary)]">{current.mastery}</strong>
                {' · '}Lektion {current.lesson_id}
              </span>
            </div>

            {current.item_type === 'vocab' && current.payload.vocab && (
              <div className="space-y-5">
                <div className="text-center py-4 space-y-3">
                  <div className="font-cyrillic text-4xl font-bold text-[var(--text-primary)]">
                    {formatRu(current.payload.vocab.word)}
                  </div>
                  <div className="flex justify-center">
                    <AudioPlayer
                      text={current.payload.vocab.word}
                      voice={current.payload.vocab.voice}
                      label="Aussprache hören"
                      autoFocusReplay
                    />
                  </div>
                </div>

                {!revealed ? (
                  <div className="flex justify-center pt-2">
                    <button
                      onClick={() => setRevealed(true)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] hover:border-[var(--accent)] font-medium text-sm transition cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Antwort aufdecken
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
                    <div className="text-center space-y-1.5">
                      <div className="text-2xl font-bold text-[var(--text-primary)]">
                        {current.payload.vocab.german}
                      </div>
                      <div className="text-xs font-mono-code text-[var(--text-muted)]">
                        /{current.payload.vocab.transliteration}/
                      </div>
                      <div className="flex justify-center pt-1">
                        <GrammarBadges item={current.payload.vocab} />
                      </div>
                    </div>

                    <div className="editorial-elevated p-4 flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-cyrillic text-base text-[var(--text-primary)]">
                          {formatRu(current.payload.vocab.example_ru)}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                          {current.payload.vocab.example_de}
                        </div>
                      </div>
                      <AudioPlayer
                        text={current.payload.vocab.example_ru}
                        voice={current.payload.vocab.voice}
                        compact
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {current.item_type === 'exercise' && current.payload.exercise && (
              <div className="space-y-4">
                {current.payload.exercise.type === 'grammar_cloze' && (
                  <GrammarCloze
                    key={`rev-${current.card_id}`}
                    exercise={current.payload.exercise}
                    onResult={() => setRevealed(true)}
                  />
                )}
                {current.payload.exercise.type === 'word_bank' && (
                  <WordBankAssembly
                    key={`rev-${current.card_id}`}
                    exercise={current.payload.exercise}
                    onResult={() => setRevealed(true)}
                  />
                )}
                {current.payload.exercise.type === 'audio_comprehension' && (
                  <AudioComprehension
                    key={`rev-${current.card_id}`}
                    exercise={current.payload.exercise}
                    onResult={() => setRevealed(true)}
                  />
                )}
                {current.payload.exercise.type === 'minimal_pair' && (
                  <MinimalPairDrill
                    key={`rev-${current.card_id}`}
                    exercise={current.payload.exercise}
                    onResult={() => setRevealed(true)}
                  />
                )}
              </div>
            )}
          </div>

          {/* FSRS Rating Buttons */}
          {revealed && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { r: 1 as const, label: 'Nochmal', cls: 'border-[var(--crimson)]/50 bg-[var(--crimson-soft)] text-[var(--crimson)]' },
                  { r: 2 as const, label: 'Schwer', cls: 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]' },
                  { r: 3 as const, label: 'Gut', cls: 'border-[var(--sage)]/50 bg-[var(--sage-soft)] text-[var(--sage)]' },
                  { r: 4 as const, label: 'Leicht', cls: 'border-[var(--indigo)]/50 bg-[var(--indigo-soft)] text-[var(--indigo)]' },
                ]
              ).map(({ r, label, cls }) => (
                <button
                  key={r}
                  disabled={submitting}
                  onClick={() => submitRating(r)}
                  className={`py-3 px-3 rounded-xl border font-semibold text-sm flex flex-col items-center gap-0.5 transition hover:opacity-90 cursor-pointer min-h-[58px] ${cls}`}
                >
                  <span>{label}</span>
                  <span className="text-[0.72rem] opacity-85 font-mono-code font-normal">
                    {current.intervals[String(r)] || '—'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
