import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioPlayer } from '../AudioPlayer';

type Props = {
  exercise: Extract<Exercise, { type: 'audio_comprehension' }>;
  onResult: (correct: boolean) => void;
};

export const AudioComprehension: React.FC<Props> = ({ exercise, onResult }) => {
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
      <div className="text-xs uppercase tracking-wider font-semibold text-[var(--indigo)]">
        Hörverstehen · {exercise.subtype === 'transcript' ? 'Transkript' : exercise.subtype === 'logical_reply' ? 'Passende Antwort' : 'Bedeutung'}
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      <AudioPlayer
        text={exercise.audio_text_ru}
        voice={exercise.voice}
        label="Audio anhören"
        showScrubber
        autoFocusReplay
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {exercise.options.map((opt, idx) => {
          const isTarget = idx === exercise.correct_index;
          const isChosen = idx === selected;
          let cls =
            'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]';
          if (answered) {
            if (isTarget) {
              cls = 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage)]';
            } else if (isChosen) {
              cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';
            } else {
              cls = 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-60';
            }
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => choose(idx)}
              disabled={answered}
              className={`min-h-[52px] px-4 py-3 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${cls}`}
            >
              <span className={exercise.subtype !== 'meaning' ? 'font-cyrillic text-base' : 'text-sm font-medium'}>
                {formatRu(opt)}
              </span>
              {answered && isTarget && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {answered && isChosen && !isTarget && <XCircle className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`rounded-xl p-4 border text-sm space-y-1.5 ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage)]/40'
              : 'bg-[var(--crimson-soft)] border-[var(--crimson)]/40'
          }`}
        >
          <div className="font-semibold text-[var(--text-primary)]">
            {isCorrect ? 'Richtig erkannt!' : 'Nicht ganz.'}
          </div>
          <div className="font-cyrillic text-base text-[var(--text-primary)]">
            {formatRu(exercise.audio_text_ru)}
          </div>
          <p className="text-[var(--text-secondary)]">{exercise.explanation_de}</p>
        </div>
      )}
    </div>
  );
};
