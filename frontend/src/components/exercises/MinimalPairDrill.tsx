import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioPlayer } from '../AudioPlayer';

type Props = {
  exercise: Extract<Exercise, { type: 'minimal_pair' }>;
  onResult: (correct: boolean) => void;
};

export const MinimalPairDrill: React.FC<Props> = ({ exercise, onResult }) => {
  const { formatRu } = useSettings();
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === exercise.correct_index;

  const choose = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    onResult(idx === exercise.correct_index);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wider font-semibold text-[var(--accent)]">
          Minimalpaar & Phonetik
        </span>
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25">
          {exercise.phonetic_focus_de}
        </span>
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      <AudioPlayer
        text={exercise.audio_text_ru}
        voice={exercise.voice}
        label="Wort anhören"
        autoFocusReplay
      />

      <div className={`grid gap-3 pt-1 ${exercise.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {exercise.options.map((opt, idx) => {
          const isTarget = idx === exercise.correct_index;
          const isChosen = idx === selected;
          let cls =
            'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]';
          if (answered) {
            if (isTarget) cls = 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage)]';
            else if (isChosen) cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';
            else cls = 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-60';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => choose(idx)}
              disabled={answered}
              className={`min-h-[88px] p-4 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 cursor-pointer ${cls}`}
            >
              <span className="font-cyrillic text-2xl font-bold">{formatRu(opt.ru)}</span>
              {answered && (
                <span className="text-xs text-[var(--text-secondary)]">{opt.german}</span>
              )}
              {answered && isTarget && <CheckCircle2 className="w-4 h-4 mt-1" />}
              {answered && isChosen && !isTarget && <XCircle className="w-4 h-4 mt-1" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`rounded-xl p-4 border text-sm space-y-2 ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage)]/40'
              : 'bg-[var(--crimson-soft)] border-[var(--crimson)]/40'
          }`}
        >
          <div className="font-semibold text-[var(--text-primary)]">
            {isCorrect
              ? 'Scharfes Gehör!'
              : `Gesprochen wurde: ${formatRu(exercise.options[exercise.correct_index].ru)}`}
          </div>
          <p className="text-[var(--text-secondary)]">{exercise.explanation_de}</p>
        </div>
      )}
    </div>
  );
};
