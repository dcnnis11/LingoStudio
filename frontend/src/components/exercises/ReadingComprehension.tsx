import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioPlayer } from '../AudioPlayer';
import { RussianText } from '../RussianText';
import { WordPopover } from '../WordPopover';

type Props = {
  exercise: Extract<Exercise, { type: 'reading_comprehension' }>;
  onResult: (correct: boolean) => void;
};

export const ReadingComprehension: React.FC<Props> = ({ exercise, onResult }) => {
  const { formatRu } = useSettings();
  const [selected, setSelected] = useState<number | null>(null);
  const [clickedWord, setClickedWord] = useState<{ word: string; rect: DOMRect } | null>(null);

  const answered = selected !== null;
  const isCorrect = selected === exercise.correct_index;

  const choose = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    onResult(idx === exercise.correct_index);
  };

  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-wider font-semibold text-[var(--sage)]">
        Leseverstehen · Tippe ein Wort zum Nachschlagen
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      <div className="editorial-elevated p-5 space-y-3">
        <div className="text-[1.1rem] leading-loose text-[var(--text-primary)]">
          <RussianText
            text={exercise.passage_ru}
            clickable
            onWordClick={(word, rect) => setClickedWord({ word, rect })}
          />
        </div>
        <div className="flex justify-end">
          <AudioPlayer text={exercise.passage_ru} voice="female" compact />
        </div>
      </div>

      <div className="font-medium text-[0.98rem] text-[var(--text-primary)] pt-1">
        {exercise.question_de}
      </div>

      <div className="grid grid-cols-1 gap-2">
        {exercise.options.map((opt, idx) => {
          const isTarget = idx === exercise.correct_index;
          const isChosen = idx === selected;
          let cls =
            'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]';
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
              className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm transition flex items-center justify-between gap-2 cursor-pointer ${cls}`}
            >
              <span>{formatRu(opt)}</span>
              {answered && isTarget && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {answered && isChosen && !isTarget && <XCircle className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`rounded-xl p-4 border text-sm ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage)]/40 text-[var(--text-secondary)]'
              : 'bg-[var(--crimson-soft)] border-[var(--crimson)]/40 text-[var(--text-secondary)]'
          }`}
        >
          <div className="font-semibold text-[var(--text-primary)] mb-1">
            {isCorrect ? 'Richtig verstanden!' : 'Schau dir die Textstelle noch einmal an.'}
          </div>
          {exercise.explanation_de}
        </div>
      )}

      <WordPopover
        queryWord={clickedWord?.word || null}
        anchorRect={clickedWord?.rect || null}
        onClose={() => setClickedWord(null)}
      />
    </div>
  );
};
