import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Undo2, XCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { Exercise } from '../../types';
import { AudioPlayer } from '../AudioPlayer';

type Tile = { id: string; text: string };

type Props = {
  exercise: Extract<Exercise, { type: 'word_bank' }>;
  onResult: (correct: boolean) => void;
};

function normalizeToken(t: string): string {
  return t.replace(/\u0301/g, '').replace(/[.,!?;:«»"()]/g, '').toLowerCase().trim();
}

export const WordBankAssembly: React.FC<Props> = ({ exercise, onResult }) => {
  const { formatRu } = useSettings();

  const initialTiles = useMemo<Tile[]>(() => {
    const all = [
      ...exercise.target_tokens.map((t, i) => ({ id: `t-${i}-${t}`, text: t })),
      ...exercise.distractors.map((t, i) => ({ id: `d-${i}-${t}`, text: t })),
    ];
    // Deterministic shuffle per exercise id
    let seed = 0;
    for (let i = 0; i < exercise.id.length; i++) {
      seed = (seed * 31 + exercise.id.charCodeAt(i)) % 100000;
    }
    const copy = [...all];
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [exercise.id, exercise.target_tokens, exercise.distractors]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [checked, setChecked] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean>(false);

  const selectedTiles = selectedIds
    .map((id) => initialTiles.find((t) => t.id === id)!)
    .filter(Boolean);
  const poolTiles = initialTiles.filter((t) => !selectedIds.includes(t.id));

  const addTile = (id: string) => {
    if (checked) return;
    setSelectedIds((prev) => [...prev, id]);
  };

  const removeTile = (id: string) => {
    if (checked) return;
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const checkAnswer = () => {
    if (checked || selectedTiles.length === 0) return;
    const expected = exercise.target_tokens.map(normalizeToken).join(' ');
    const actual = selectedTiles.map((t) => normalizeToken(t.text)).join(' ');
    const ok = expected === actual;
    setIsCorrect(ok);
    setChecked(true);
    onResult(ok);
  };

  return (
    <div className="space-y-4">
      <div className="text-xs uppercase tracking-wider font-semibold text-[var(--gold)]">
        Satzbau · Wortbausteine (inkl. Ablenker)
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-primary)]">{exercise.prompt_de}</h3>

      {/* Selected sentence tray */}
      <div
        className={`min-h-[76px] p-3 rounded-xl border-2 border-dashed flex flex-wrap gap-2 items-center transition ${
          checked
            ? isCorrect
              ? 'border-[var(--sage)] bg-[var(--sage-soft)]'
              : 'border-[var(--crimson)] bg-[var(--crimson-soft)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
        }`}
      >
        {selectedTiles.length === 0 && (
          <span className="text-sm text-[var(--text-muted)] px-1">
            Tippe auf die russischen Bausteine unten, um den Satz zu bauen …
          </span>
        )}
        {selectedTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => removeTile(tile.id)}
            disabled={checked}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-[var(--text-primary)] font-cyrillic text-base font-medium hover:opacity-85 transition cursor-pointer"
          >
            {formatRu(tile.text)}
          </button>
        ))}
      </div>

      {/* Tile pool */}
      <div className="flex flex-wrap gap-2 pt-1">
        {poolTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => addTile(tile.id)}
            disabled={checked}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-cyrillic text-base transition cursor-pointer"
          >
            {formatRu(tile.text)}
          </button>
        ))}
      </div>

      {!checked && (
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={checkAnswer}
            disabled={selectedTiles.length === 0}
            className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-medium text-sm hover:bg-[var(--accent-hover)] disabled:opacity-40 transition cursor-pointer min-h-[44px]"
          >
            Prüfen
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds((p) => p.slice(0, -1))}
            disabled={selectedIds.length === 0}
            className="px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] disabled:opacity-40 cursor-pointer min-h-[44px]"
            title="Letzten Baustein entfernen"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            disabled={selectedIds.length === 0}
            className="px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] disabled:opacity-40 cursor-pointer min-h-[44px]"
            title="Zurücksetzen"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      )}

      {checked && (
        <div
          className={`rounded-xl p-4 border text-sm space-y-2.5 ${
            isCorrect
              ? 'bg-[var(--sage-soft)] border-[var(--sage)]/40'
              : 'bg-[var(--crimson-soft)] border-[var(--crimson)]/40'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            {isCorrect ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--sage)]" />
            ) : (
              <XCircle className="w-4 h-4 text-[var(--crimson)]" />
            )}
            <span>{isCorrect ? 'Perfekt zusammengesetzt!' : 'Die Wortfolge oder Form stimmt noch nicht.'}</span>
          </div>
          <div className="font-cyrillic text-lg text-[var(--text-primary)]">
            {formatRu(exercise.translation_ru)}
          </div>
          <AudioPlayer text={exercise.translation_ru} voice={exercise.voice} label="Lösung anhören" />
          <p className="text-[var(--text-secondary)]">{exercise.explanation_de}</p>
        </div>
      )}
    </div>
  );
};
