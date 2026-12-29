// Server TTS for the AI whiteboard (Deepgram Aura 2 via
// POST /api/revision-classroom/tts), with an in-memory object-URL cache.
// Every failure mode (no token, non-200, network error, play() rejection)
// returns null so the caller can fall back to browser speechSynthesis.

import { isDataSaverEnabled } from '@/lib/dataSaver';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const cache = new Map<string, Promise<string | null>>();

// Shared fetch helper: POST text to a server TTS endpoint and return an
// object URL for the audio, or null on any failure (no token, non-200,
// network error) so callers can fall back to browser speechSynthesis.
export async function fetchServerTtsAudioUrl(path: string, text: string, voice?: string): Promise<string | null> {
  try {
    const token = localStorage.getItem('brilla_token');
    if (!token) return null;
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(voice ? { text, voice } : { text }),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size === 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function cachedAudioUrl(text: string): Promise<string | null> {
  const existing = cache.get(text);
  if (existing) return existing;
  const request = fetchServerTtsAudioUrl('/revision-classroom/tts', text);
  cache.set(text, request);
  return request;
}

// Fire-and-forget warm of the client cache (and, on a miss, the server-side
// R2 cache). Errors are swallowed by design.
export function prefetchTtsAudio(text?: string): void {
  if (!text || typeof window === 'undefined' || isDataSaverEnabled()) return;
  void cachedAudioUrl(text);
}

// Returns a started Audio element, or null when server audio is unavailable
// (caller falls back to speechSynthesis).
export async function playTtsAudio(text: string): Promise<HTMLAudioElement | null> {
  if (!text || typeof window === 'undefined') return null;
  const url = await cachedAudioUrl(text);
  if (!url) return null;
  try {
    const audio = new Audio(url);
    await audio.play();
    return audio;
  } catch {
    return null;
  }
}

// Revoke every cached object URL (call on unmount).
export function releaseTtsAudioCache(): void {
  cache.forEach((p) => {
    void p.then((url) => {
      if (url) URL.revokeObjectURL(url);
    });
  });
  cache.clear();
}
