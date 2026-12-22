import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioPlayer } from '../AudioPlayer';

type Props = {
  exercise: Extract<Exercise, { type: 'grammar_cloze' }>;
  onResult: (correct: boolean) => void;
};

export const GrammarCloze: React.FC<Props> = ({ exercise, onResult }) => {
  const { formatRu } = useSettings();
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === exercise.correct_index;

  const parts = exercise.sentence_ru.split('___');
  const fullSentence = exercise.sentence_ru.replace('___', exercise.options[exercise.correct_index]);

  const choose = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    onResult(idx === exercise.correct_index);
  };

  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-wider font-semibold text-[var(--accent)]">
        Grammatik-Lückentext
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      <div className="editorial-elevated p-5 space-y-2">
        <div className="font-cyrillic text-2xl leading-relaxed text-[var(--text-primary)]">
          {formatRu(parts[0] || '')}
          <span
            className={`inline-block px-3 py-0.5 mx-1 rounded-lg border-b-2 min-w-[84px] text-center align-baseline ${
              !answered
                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                : isCorrect
                ? 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage)]'
                : 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]'
            }`}
          >
            {answered ? formatRu(exercise.options[selected]) : ' ··· '}
          </span>
          {formatRu(parts.slice(1).join('___'))}
        </div>
        <div className="text-sm text-[var(--text-muted)] italic">{exercise.sentence_de}</div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        {exercise.options.map((opt, idx) => {
          const isTarget = idx === exercise.correct_index;
          const isChosen = idx === selected;
          let cls =
            'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]';
          if (answered) {
            if (isTarget) cls = 'bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage)]';
            else if (isChosen) cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';
            else cls = 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-55';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => choose(idx)}
              disabled={answered}
              className={`min-h-[48px] px-5 py-2.5 rounded-xl border font-cyrillic text-lg font-medium transition flex items-center gap-2 cursor-pointer ${cls}`}
            >
              <span>{formatRu(opt)}</span>
              {answered && isTarget && <CheckCircle2 className="w-4 h-4" />}
              {answered && isChosen && !isTarget && <XCircle className="w-4 h-4" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`rounded-xl p-4 border text-sm space-y-2.5 ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage)]/40'
              : 'bg-[var(--crimson-soft)] border-[var(--crimson)]/40'
          }`}
        >
          <div className="font-semibold text-[var(--text-primary)]">
            {isCorrect
              ? 'Korrekt!'
              : `Richtige Form: „${formatRu(exercise.options[exercise.correct_index])}“`}
          </div>
          <AudioPlayer text={fullSentence} voice={exercise.voice} label="Vollständigen Satz hören" />
          <p className="text-[var(--text-secondary)]">{exercise.explanation_de}</p>
        </div>
      )}
    </div>
  );
};
