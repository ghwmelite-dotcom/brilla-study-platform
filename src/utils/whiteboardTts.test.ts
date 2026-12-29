// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { playTtsAudio, prefetchTtsAudio, releaseTtsAudioCache } from './whiteboardTts';

beforeEach(() => {
  localStorage.setItem('brilla_token', 'test-only');
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['audio']) })));
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL: vi.fn() });
  vi.stubGlobal('Audio', class { async play() {} });
});

afterEach(async () => {
  releaseTtsAudioCache();
  await Promise.resolve();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it.each(['browser', 'library'])('skips speculative audio with %s data saver but plays on demand', async source => {
  if (source === 'library') localStorage.setItem('brilla:library-lite', '1');
  else vi.stubGlobal('navigator', { connection: { saveData: true } });
  prefetchTtsAudio('next');
  expect(fetch).not.toHaveBeenCalled();
  expect(await playTtsAudio('next')).not.toBeNull();
  expect(await playTtsAudio('next')).not.toBeNull();
  expect(fetch).toHaveBeenCalledOnce();
});

it('shares normal prefetch with playback', async () => {
  prefetchTtsAudio('next');
  expect(fetch).toHaveBeenCalledOnce();
  expect(await playTtsAudio('next')).not.toBeNull();
  expect(fetch).toHaveBeenCalledOnce();
});
