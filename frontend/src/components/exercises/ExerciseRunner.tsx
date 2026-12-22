import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { api } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioComprehension } from './AudioComprehension';
import { GrammarCloze } from './GrammarCloze';
import { MatchingPairs } from './MatchingPairs';
import { MinimalPairDrill } from './MinimalPairDrill';
import { ReadingComprehension } from './ReadingComprehension';
import { WordBankAssembly } from './WordBankAssembly';

interface ExerciseRunnerProps {
  lessonId: number;
  exercises: Exercise[];
  onLessonCompleted: () => void;
}

export const ExerciseRunner: React.FC<ExerciseRunnerProps> = ({
  lessonId,
  exercises,
  onLessonCompleted,
}) => {
  const { refreshStats, showToast, formatRu } = useSettings();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [completing, setCompleting] = useState(false);
  const [summary, setSummary] = useState<{
    xp_awarded: number;
    score_pct: number;
    newly_unlocked_vocab_count: number;
    newly_unlocked_vocab: { id: string; word: string; german: string; pos: string }[];
    next_lesson_id: number | null;
    obsidian_synced: boolean;
  } | null>(null);

  const current = exercises[index];
  const currentAnswered = current ? current.id in results : false;
  const correctCount = Object.values(results).filter(Boolean).length;
  const progressPct = Math.round(((index + (currentAnswered ? 1 : 0)) / Math.max(1, exercises.length)) * 100);

  const handleResult = async (correct: boolean) => {
    if (!current || current.id in results) return;
    setResults((prev) => ({ ...prev, [current.id]: correct }));
    try {
      await api.recordExerciseResult(lessonId, current.id, correct);
    } catch {
      // ignore transient error
    }
  };

  const handleNext = async () => {
    if (index + 1 < exercises.length) {
      setIndex(index + 1);
      return;
    }
    // Finish lesson & auto-unlock Vokabelheft
    setCompleting(true);
    const totalCorrect = Object.values(results).filter(Boolean).length;
    const scorePct = Math.round((totalCorrect / Math.max(1, exercises.length)) * 100);
    try {
      const res = await api.completeLesson(lessonId, scorePct, exercises.length);
      setSummary({
        xp_awarded: res.xp_awarded,
        score_pct: scorePct,
        newly_unlocked_vocab_count: res.newly_unlocked_vocab_count,
        newly_unlocked_vocab: res.newly_unlocked_vocab,
        next_lesson_id: res.next_lesson_id,
        obsidian_synced: res.obsidian_synced,
      });
      await refreshStats();
      onLessonCompleted();
      showToast(
        res.obsidian_synced
          ? `Lektion abgeschlossen! ${res.newly_unlocked_vocab_count} Vokabeln nach Obsidian synchronisiert.`
          : `Lektion abgeschlossen! +${res.xp_awarded} XP`
      );
    } catch {
      showToast('Abschluss konnte nicht gespeichert werden.');
    } finally {
      setCompleting(false);
    }
  };

  if (summary) {
    return (
      <div className="editorial-card p-6 lg:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Lektion {lessonId} gemeistert!</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Alle neuen Wörter wurden automatisch in dein Vokabelheft und deine FSRS-Wiederholung übernommen.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="editorial-elevated p-4 text-center">
            <div className="text-2xl font-bold text-[var(--sage)]">{summary.score_pct}%</div>
            <div className="text-xs text-[var(--text-muted)]">Genauigkeit</div>
          </div>
          <div className="editorial-elevated p-4 text-center">
            <div className="text-2xl font-bold text-[var(--gold)]">+{summary.xp_awarded}</div>
            <div className="text-xs text-[var(--text-muted)]">XP</div>
          </div>
          <div className="editorial-elevated p-4 text-center">
            <div className="text-2xl font-bold text-[var(--accent)]">
              {summary.newly_unlocked_vocab_count}
            </div>
            <div className="text-xs text-[var(--text-muted)]">Neue Wörter</div>
          </div>
        </div>

        {summary.obsidian_synced && (
          <div className="flex items-center gap-2 text-xs text-[var(--sage)] bg-[var(--sage-soft)] px-3 py-2 rounded-lg border border-[var(--sage)]/30">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Obsidian-Vokabelheft (`Vokabelheft.md`) wurde live aktualisiert.</span>
          </div>
        )}

        {summary.newly_unlocked_vocab.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">
              Vorschau freigeschalteter Vokabeln
            </div>
            <div className="flex flex-wrap gap-2">
              {summary.newly_unlocked_vocab.map((v) => (
                <span
                  key={v.id}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs"
                >
                  <span className="font-cyrillic font-semibold text-[var(--text-primary)]">
                    {formatRu(v.word)}
                  </span>{' '}
                  <span className="text-[var(--text-muted)]">— {v.german}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          {summary.next_lesson_id && (
            <Link
              to={`/lessons/${summary.next_lesson_id}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-medium text-sm hover:bg-[var(--accent-hover)] transition"
            >
              Weiter zu Lektion {summary.next_lesson_id}
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
          <Link
            to="/vokabelheft"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-sm font-medium hover:border-[var(--border-strong)] transition"
          >
            <BookOpen className="w-4 h-4" />
            Vokabelheft öffnen
          </Link>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="space-y-5">
      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Aufgabe <strong className="text-[var(--text-primary)]">{index + 1}</strong> von{' '}
            {exercises.length}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--sage)]" />
            {correctCount} richtig
          </span>
        </div>
        <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Exercise card */}
      <div className="editorial-card p-5 lg:p-7">
        {current.type === 'audio_comprehension' && (
          <AudioComprehension key={current.id} exercise={current} onResult={handleResult} />
        )}
        {current.type === 'word_bank' && (
          <WordBankAssembly key={current.id} exercise={current} onResult={handleResult} />
        )}
        {current.type === 'grammar_cloze' && (
          <GrammarCloze key={current.id} exercise={current} onResult={handleResult} />
        )}
        {current.type === 'reading_comprehension' && (
          <ReadingComprehension key={current.id} exercise={current} onResult={handleResult} />
        )}
        {current.type === 'minimal_pair' && (
          <MinimalPairDrill key={current.id} exercise={current} onResult={handleResult} />
        )}
        {current.type === 'matching_pairs' && (
          <MatchingPairs key={current.id} exercise={current} onResult={handleResult} />
        )}
      </div>

      {/* Advance button */}
      {currentAnswered && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleNext}
            disabled={completing}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] text-white font-semibold text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer min-h-[46px]"
          >
            <span>
              {index + 1 < exercises.length
                ? 'Nächste Aufgabe'
                : completing
                ? 'Speichere …'
                : 'Lektion abschließen'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
