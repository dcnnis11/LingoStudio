import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { buildTtsUrl } from '../api';
import { useSettings } from '../context/SettingsContext';
import type { PlaybackSpeed, VoiceType } from '../types';

interface AudioPlayerProps {
  text: string;
  voice?: VoiceType;
  label?: string;
  compact?: boolean;
  showSpeedControls?: boolean;
  showScrubber?: boolean;
  autoFocusReplay?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  text,
  voice = 'female',
  label,
  compact = false,
  showSpeedControls = true,
  showScrubber = false,
  autoFocusReplay = false,
}) => {
  const { playbackSpeed, setPlaybackSpeed } = useSettings();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  const url = buildTtsUrl(text, voice, 'ru');

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    setDuration(0);
    setError(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [url]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
      return;
    }
    setError(false);
    setLoading(true);
    try {
      el.playbackRate = playbackSpeed;
      await el.play();
      setPlaying(true);
    } catch {
      setError(true);
      setPlaying(false);
    } finally {
      setLoading(false);
    }
  };

  const replay = async () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.playbackRate = playbackSpeed;
    setError(false);
    setLoading(true);
    try {
      await el.play();
      setPlaying(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!autoFocusReplay) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        replay();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (audioRef.current && duration > 0) {
      audioRef.current.currentTime = (val / 100) * duration;
      setProgress(val);
    }
  };

  const voiceLabel = voice === 'male' ? 'Дмитрий' : 'Светлана';

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1">
        <audio
          ref={audioRef}
          src={url}
          preload="none"
          onEnded={() => {
            setPlaying(false);
            setProgress(0);
          }}
          onError={() => {
            setPlaying(false);
            setLoading(false);
            setError(true);
          }}
        />
        <button
          type="button"
          onClick={togglePlay}
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition cursor-pointer ${
            playing
              ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
              : error
              ? 'bg-[var(--crimson-soft)] border-[var(--crimson)] text-[var(--crimson)]'
              : 'bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white'
          }`}
          title={`Anhören (${voiceLabel}, ${playbackSpeed}x)`}
          aria-label="Audio abspielen"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : playing ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
        </button>
      </span>
    );
  }

  return (
    <div className="editorial-elevated p-3 flex flex-col gap-2.5">
      <audio
        ref={audioRef}
        src={url}
        preload="none"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => {
          const d = e.currentTarget.duration || 0;
          if (d > 0) setProgress((e.currentTarget.currentTime / d) * 100);
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onError={() => {
          setPlaying(false);
          setLoading(false);
          setError(true);
        }}
      />

      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={togglePlay}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-white font-medium text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer min-h-[42px]"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : playing ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 fill-current" />
          )}
          <span>{label || (playing ? 'Pause' : 'Abspielen')}</span>
        </button>

        <button
          type="button"
          onClick={replay}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] text-xs font-medium transition cursor-pointer min-h-[42px]"
          title="Nochmal abspielen (Taste R)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Nochmal {autoFocusReplay ? '(R)' : ''}</span>
        </button>

        <span className="text-xs px-2 py-1 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-cyrillic">
          {voiceLabel}
        </span>

        {showSpeedControls && (
          <div className="ml-auto flex items-center gap-1 bg-[var(--bg-card)] p-1 rounded-lg border border-[var(--border-subtle)]">
            {([0.75, 1.0, 1.25] as PlaybackSpeed[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPlaybackSpeed(s)}
                className={`px-2 py-1 text-xs rounded-md font-mono-code transition cursor-pointer ${
                  playbackSpeed === s
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {s === 1 ? '1.0x' : `${s}x`}
              </button>
            ))}
          </div>
        )}
      </div>

      {showScrubber && (
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={handleSeek}
            className="w-full accent-[var(--accent)] cursor-pointer h-1.5"
            aria-label="Audio-Fortschritt"
          />
          <span className="text-[0.7rem] font-mono-code text-[var(--text-muted)] min-w-[36px] text-right">
            {duration > 0 ? `${duration.toFixed(1)}s` : '--'}
          </span>
        </div>
      )}

      {error && (
        <div className="text-xs text-[var(--crimson)]">
          Audio konnte nicht geladen werden. Bitte erneut versuchen.
        </div>
      )}
    </div>
  );
};
