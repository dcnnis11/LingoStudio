import React from 'react';
import { AlertTriangle, BookMarked, Globe2, Lightbulb } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import type { Merkkasten as MerkkastenType } from '../types';
import { MarkdownLite } from './MarkdownLite';

const STYLES: Record<
  MerkkastenType['kind'],
  { label: string; border: string; bg: string; iconColor: string; Icon: React.FC<{ className?: string }> }
> = {
  merksatz: {
    label: 'Merksatz',
    border: 'border-l-[var(--indigo)]',
    bg: 'bg-[var(--indigo-soft)]',
    iconColor: 'text-[var(--indigo)]',
    Icon: BookMarked,
  },
  achtung: {
    label: 'Achtung: Betonung & Falle',
    border: 'border-l-[var(--accent)]',
    bg: 'bg-[var(--accent-soft)]',
    iconColor: 'text-[var(--accent)]',
    Icon: AlertTriangle,
  },
  eselsbruecke: {
    label: 'Eselsbrücke',
    border: 'border-l-[var(--sage)]',
    bg: 'bg-[var(--sage-soft)]',
    iconColor: 'text-[var(--sage)]',
    Icon: Lightbulb,
  },
  kultur: {
    label: 'Kultur & Kontext',
    border: 'border-l-[var(--gold)]',
    bg: 'bg-[var(--gold-soft)]',
    iconColor: 'text-[var(--gold)]',
    Icon: Globe2,
  },
};

export const MerkkastenCard: React.FC<{ item: MerkkastenType }> = ({ item }) => {
  const { formatRu } = useSettings();
  const cfg = STYLES[item.kind] || STYLES.merksatz;
  const Icon = cfg.Icon;
  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] border-l-4 ${cfg.border} ${cfg.bg} p-4 min-w-0 max-w-full overflow-hidden`}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className={`w-4 h-4 shrink-0 ${cfg.iconColor}`} />
        <span className={`text-xs uppercase tracking-wider font-semibold ${cfg.iconColor}`}>
          {cfg.label}
        </span>
      </div>
      <div className="font-semibold text-[0.96rem] text-[var(--text-primary)] mb-1">
        {formatRu(item.title_de)}
      </div>
      <MarkdownLite content={item.body_md} className="text-sm" />
    </div>
  );
};
