import React, { useMemo, useState } from 'react';
import { CheckCircle2, Volume2 } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { playRussianAudio } from '../../utils/audioManager';

type Props = {
  exercise: Extract<Exercise, { type: 'matching_pairs' }>;
  onResult: (correct: boolean) => void;
};

export const MatchingPairs: React.FC<Props> = ({ exercise, onResult }) => {
  const { formatRu, playbackSpeed } = useSettings();

  const shuffledRight = useMemo(() => {
    const arr = exercise.pairs.map((p, i) => ({ idx: i, text: p.right }));
    let seed = 0;
    for (let i = 0; i < exercise.id.length; i++) seed = (seed * 37 + exercise.id.charCodeAt(i)) % 99991;
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const j = seed % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [exercise.id, exercise.pairs]);

  const [activeLeft, setActiveLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [wrongPair, setWrongPair] = useState<{ l: number; r: number } | null>(null);
  const [hadMistake, setHadMistake] = useState(false);
  const [finished, setFinished] = useState(false);

  const handleLeft = (idx: number) => {
    if (matched.includes(idx)) return;
    setActiveLeft(idx);
    const p = exercise.pairs[idx];
    const audioText = p.audio_ru || (exercise.mode !== 'cyrillic_german' ? p.left : null);
    if (audioText || exercise.mode === 'cyrillic_german') {
      playRussianAudio(p.audio_ru || p.left, exercise.voice, playbackSpeed);
    }
  };

  const handleRight = (rightIdx: number) => {
    if (matched.includes(rightIdx) || activeLeft === null) return;
    if (activeLeft === rightIdx) {
      const next = [...matched, rightIdx];
      setMatched(next);
      setActiveLeft(null);
      if (next.length === exercise.pairs.length) {
        setFinished(true);
        onResult(!hadMistake);
      }
    } else {
      setHadMistake(true);
      setWrongPair({ l: activeLeft, r: rightIdx });
      window.setTimeout(() => {
        setWrongPair(null);
        setActiveLeft(null);
      }, 550);
    }
  };

  const modeLabel =
    exercise.mode === 'audio_cyrillic'
      ? 'Audio ↔ Kyrillisch'
      : exercise.mode === 'nom_case'
      ? 'Nominativ ↔ Kasusform'
      : 'Kyrillisch ↔ Deutsch';

  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-wider font-semibold text-[var(--indigo)]">
        Paare zuordnen · {modeLabel}
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      <div className="grid grid-cols-2 gap-3">
        {/* Left column */}
        <div className="space-y-2">
          {exercise.pairs.map((p, idx) => {
            const isDone = matched.includes(idx);
            const isSelected = activeLeft === idx;
            const isWrong = wrongPair?.l === idx;
            let cls = 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]';
            if (isDone) cls = 'bg-[var(--sage-soft)] border-[var(--sage)]/50 text-[var(--sage)] opacity-75';
            else if (isWrong) cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';
            else if (isSelected) cls = 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]';

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleLeft(idx)}
                disabled={isDone}
                className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${cls}`}
              >
                {exercise.mode === 'audio_cyrillic' ? (
                  <span className="inline-flex items-center gap-2 text-sm font-medium">
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{isDone ? formatRu(p.audio_ru || p.left) : `Hörprobe ${idx + 1}`}</span>
                  </span>
                ) : (
                  <span className="font-cyrillic text-base">{formatRu(p.left)}</span>
                )}
                {isDone && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Right column */}
        <div className="space-y-2">
          {shuffledRight.map((item) => {
            const isDone = matched.includes(item.idx);
            const isWrong = wrongPair?.r === item.idx;
            let cls = 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]';
            if (isDone) cls = 'bg-[var(--sage-soft)] border-[var(--sage)]/50 text-[var(--sage)] opacity-75';
            else if (isWrong) cls = 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]';

            return (
              <button
                key={item.idx}
                type="button"
                onClick={() => handleRight(item.idx)}
                disabled={isDone}
                className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${cls}`}
              >
                <span className={exercise.mode === 'cyrillic_german' ? 'text-sm font-medium' : 'font-cyrillic text-base'}>
                  {formatRu(item.text)}
                </span>
                {isDone && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {finished && (
        <div className="rounded-xl p-4 border bg-[var(--sage-soft)] border-[var(--sage)]/40 text-sm space-y-1">
          <div className="font-semibold text-[var(--text-primary)]">
            {hadMistake ? 'Alle Paare gelöst!' : 'Fehlerfrei zugeordnet!'}
          </div>
          <p className="text-[var(--text-secondary)]">{exercise.explanation_de}</p>
        </div>
      )}
    </div>
  );
};
