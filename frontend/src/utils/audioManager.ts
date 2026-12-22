import { buildTtsUrl } from '../api';
import type { VoiceType } from '../types';

let currentAudio: HTMLAudioElement | null = null;
let lastRequest: { text: string; voice: VoiceType; speed: number } | null = null;

export function playRussianAudio(
  text: string,
  voice: VoiceType = 'female',
  speed = 1.0,
  onEnd?: () => void
): HTMLAudioElement {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }
  const url = buildTtsUrl(text, voice, 'ru');
  const audio = new Audio(url);
  audio.playbackRate = speed;
  lastRequest = { text, voice, speed };
  if (onEnd) {
    audio.addEventListener('ended', onEnd, { once: true });
    audio.addEventListener('error', onEnd, { once: true });
  }
  currentAudio = audio;
  audio.play().catch(() => {
    if (onEnd) onEnd();
  });
  return audio;
}

export function replayLastAudio() {
  if (lastRequest) {
    playRussianAudio(lastRequest.text, lastRequest.voice, lastRequest.speed);
  }
}

export function stopCurrentAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}
