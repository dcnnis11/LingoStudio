import React, { useEffect, useState } from 'react';
import { Blocks } from 'lucide-react';
import { api } from '../api';
import { AudioPlayer } from '../components/AudioPlayer';
import { useSettings } from '../context/SettingsContext';
import type { RootFamily } from '../types';

export const Wortbaukasten: React.FC = () => {
  const { formatRu } = useSettings();
  const [roots, setRoots] = useState<RootFamily[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getRoots()
      .then((res) => {
        setRoots(res.roots);
        if (res.roots.length > 0) setActiveId(res.roots[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-96 editorial-card animate-pulse" />;

  const active = roots.find((r) => r.id === activeId) || roots[0];

  return (
    <div className="space-y-6">
      <header>
        <div className="text-xs uppercase tracking-wider font-semibold text-[var(--gold)] flex items-center gap-1.5">
          <Blocks className="w-3.5 h-3.5" />
          <span>Morphologischer Wurzel- & Präfix-Explorer</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight mt-0.5">Wortbaukasten</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Entdecke, wie das Russische aus 20 produktiven Wortwurzeln durch Präfixe Dutzende
          präzise Alltagsverben bildet.
        </p>
      </header>

      {/* Root Chips */}
      <div className="flex flex-wrap gap-2">
        {roots.map((r) => (
          <button
            key={r.id}
            onClick={() => setActiveId(r.id)}
            className={`px-3.5 py-2 rounded-xl border text-sm transition cursor-pointer flex items-center gap-2 ${
              active?.id === r.id
                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <span className="font-cyrillic font-bold">{r.root_ru}</span>
            <span className="text-xs opacity-80">{r.core_meaning_de}</span>
          </button>
        ))}
      </div>

      {/* Selected Root Family */}
      {active && (
        <section className="space-y-4">
          <div className="editorial-card p-6 space-y-2">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="font-cyrillic text-3xl font-bold text-[var(--accent)]">
                {active.root_ru}
              </span>
              <span className="text-lg font-semibold text-[var(--text-primary)]">
                „{active.core_meaning_de}“
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {active.explanation_de}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {active.derivations.map((d, idx) => (
              <article
                key={idx}
                className="editorial-card p-4 lg:p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--indigo-soft)] text-[var(--indigo)] text-xs font-mono-code font-semibold">
                        {d.prefix}
                      </span>
                      <span className="font-cyrillic text-xl font-bold text-[var(--text-primary)]">
                        {formatRu(d.word_ru)}
                      </span>
                      <span className="text-[0.68rem] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                        {d.aspect}
                      </span>
                    </div>
                    <AudioPlayer text={d.word_ru} voice={d.voice} compact />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{d.german}</div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {d.nuance_de}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-start justify-between gap-2">
                  <div className="text-xs">
                    <div className="font-cyrillic text-sm text-[var(--text-primary)]">
                      {formatRu(d.example_ru)}
                    </div>
                    <div className="text-[var(--text-muted)]">{d.example_de}</div>
                  </div>
                  <AudioPlayer text={d.example_ru} voice={d.voice} compact />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
