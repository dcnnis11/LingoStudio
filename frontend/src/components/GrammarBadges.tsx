import React from 'react';
import type { VocabItem } from '../types';

export const GrammarBadges: React.FC<{ item: VocabItem; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  const g = item.grammar || {};
  const pills: { label: string; tone: string }[] = [];

  const posMap: Record<string, string> = {
    noun: 'Subst.',
    verb: 'Verb',
    adjective: 'Adj.',
    adverb: 'Adv.',
    preposition: 'Präp.',
    pronoun: 'Pron.',
    conjunction: 'Konj.',
    particle: 'Partikel',
    numeral: 'Zahlw.',
    phrase: 'Wendung',
  };
  pills.push({
    label: posMap[item.pos] || item.pos,
    tone: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  });

  if (item.pos === 'noun' && g.gender) {
    const gTone =
      g.gender === 'm'
        ? 'bg-[var(--indigo-soft)] text-[var(--indigo)] border-[var(--indigo)]/30'
        : g.gender === 'f'
        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/30'
        : g.gender === 'n'
        ? 'bg-[var(--gold-soft)] text-[var(--gold)] border-[var(--gold)]/30'
        : 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage)]/30';
    pills.push({ label: `${g.gender}.`, tone: gTone });
    if (g.animate) {
      pills.push({
        label: 'belebt',
        tone: 'bg-[var(--crimson-soft)] text-[var(--crimson)] border-[var(--crimson)]/30',
      });
    }
  }

  if (item.pos === 'verb') {
    if (g.aspect) {
      const label = g.aspect === 'impf' ? 'НСВ (impf.)' : g.aspect === 'pf' ? 'СВ (pf.)' : 'biasp.';
      const tone =
        g.aspect === 'pf'
          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/30'
          : 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage)]/30';
      pills.push({ label, tone });
    }
    if (!compact && g.conjugation) {
      pills.push({
        label: `Konj. ${g.conjugation}`,
        tone: 'bg-[var(--indigo-soft)] text-[var(--indigo)] border-[var(--indigo)]/30',
      });
    }
  }

  if (g.cases && g.cases.length > 0) {
    pills.push({
      label: `+ ${g.cases.join('/')}`,
      tone: 'bg-[var(--gold-soft)] text-[var(--gold)] border-[var(--gold)]/30',
    });
  }

  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {pills.map((p, i) => (
        <span
          key={i}
          className={`inline-flex items-center px-2 py-0.5 text-[0.7rem] font-medium rounded-md border ${p.tone}`}
        >
          {p.label}
        </span>
      ))}
    </div>
  );
};
