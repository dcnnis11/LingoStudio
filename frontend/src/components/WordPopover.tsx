import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Loader2, Volume2, X } from 'lucide-react';
import { api } from '../api';
import { useSettings } from '../context/SettingsContext';
import type { VocabItem } from '../types';
import { playRussianAudio } from '../utils/audioManager';
import { GrammarBadges } from './GrammarBadges';

interface WordPopoverProps {
  queryWord: string | null;
  anchorRect: DOMRect | null;
  onClose: () => void;
}

export const WordPopover: React.FC<WordPopoverProps> = ({ queryWord, anchorRect, onClose }) => {
  const { formatRu, playbackSpeed, showToast } = useSettings();
  const [loading, setLoading] = useState(false);
  const [vocab, setVocab] = useState<VocabItem | null>(null);
  const [lessonTitle, setLessonTitle] = useState<string>('');
  const [inNotebook, setInNotebook] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!queryWord) return;
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setVocab(null);

    api
      .lookupWord(queryWord)
      .then((res) => {
        if (cancelled) return;
        if (res.found && res.vocab) {
          setVocab(res.vocab);
          setLessonTitle(res.lesson_title_de ? `L${res.lesson_id}: ${res.lesson_title_de}` : '');
          setInNotebook(Boolean(res.in_vokabelheft));
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [queryWord]);

  if (!queryWord) return null;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
  const style: React.CSSProperties = isMobile
    ? { position: 'fixed', left: 12, right: 12, bottom: 76, zIndex: 60, maxHeight: '70vh', overflowY: 'auto' }
    : anchorRect
    ? {
        position: 'fixed',
        top: Math.max(68, Math.min(window.innerHeight - 360, anchorRect.bottom + 8)),
        left: Math.max(16, Math.min(window.innerWidth - 360, anchorRect.left)),
        width: 344,
        zIndex: 60,
        maxHeight: 'calc(100vh - 96px)',
        overflowY: 'auto',
      }
    : { position: 'fixed', bottom: 24, right: 24, width: 344, zIndex: 60 };

  const handleSave = async () => {
    if (!vocab) return;
    try {
      await api.unlockVocab({ vocab_id: vocab.id, source: 'reading', bookmarked: true });
      setInNotebook(true);
      showToast(`„${formatRu(vocab.word)}“ im Vokabelheft gespeichert`);
    } catch {
      showToast('Konnte Wort nicht speichern');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50" onClick={onClose} />
      <div
        style={style}
        className="editorial-card p-4 shadow-[var(--shadow-card)] border-[var(--border-strong)]"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="font-cyrillic text-xl font-bold text-[var(--text-primary)]">
            {formatRu(vocab ? vocab.word : queryWord)}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => playRussianAudio(vocab ? vocab.word : queryWord, vocab?.voice || 'female', playbackSpeed)}
              className="p-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 transition cursor-pointer"
              title="Anhören"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)] py-3">
            <Loader2 className="w-4 h-4 animate-spin" />
            Suche im Curriculum …
          </div>
        )}

        {!loading && notFound && (
          <div className="text-sm text-[var(--text-muted)] space-y-1 py-1">
            <p>Kein direkter Vokabel-Eintrag gefunden (evtl. flektierte Form oder Name).</p>
            <p className="text-xs">Du kannst das Wort trotzdem über das Lautsprecher-Symbol anhören.</p>
          </div>
        )}

        {!loading && vocab && (
          <div className="space-y-2.5">
            <div className="text-xs text-[var(--text-muted)] font-mono-code">
              /{vocab.transliteration}/
            </div>
            <div className="text-base font-semibold text-[var(--text-primary)]">{vocab.german}</div>
            <GrammarBadges item={vocab} />

            {(vocab.grammar.genitive_sg || vocab.grammar.aspect_pair || vocab.grammar.form_1sg) && (
              <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] rounded-lg p-2 space-y-0.5 border border-[var(--border-subtle)]">
                {vocab.pos === 'noun' && (
                  <div>
                    Gen. Sg.: <span className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.grammar.genitive_sg || '—')}</span>
                    {' · '}
                    Pl.: <span className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.grammar.nominative_pl || '—')}</span>
                  </div>
                )}
                {vocab.pos === 'verb' && (
                  <>
                    {vocab.grammar.aspect_pair && (
                      <div>
                        Partner: <span className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.grammar.aspect_pair)}</span>
                      </div>
                    )}
                    <div>
                      1. Sg.: <span className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.grammar.form_1sg || '—')}</span>
                      {' · '}
                      3. Pl.: <span className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.grammar.form_3pl || '—')}</span>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="text-xs border-t border-[var(--border-subtle)] pt-2">
              <div className="font-cyrillic text-[var(--text-primary)]">{formatRu(vocab.example_ru)}</div>
              <div className="text-[var(--text-muted)] mt-0.5">{vocab.example_de}</div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[0.7rem] text-[var(--text-muted)] truncate max-w-[160px]">{lessonTitle}</span>
              <button
                onClick={handleSave}
                disabled={inNotebook}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  inNotebook
                    ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                    : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                }`}
              >
                {inNotebook ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                {inNotebook ? 'Im Vokabelheft' : 'Speichern'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
