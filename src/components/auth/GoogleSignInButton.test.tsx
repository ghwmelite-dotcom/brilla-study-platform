// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  initiateGoogleAuth: vi.fn(),
}));

vi.mock('../../stores/authStore', () => ({
  useAuthStore: () => ({
    initiateGoogleAuth: mocks.initiateGoogleAuth,
  }),
}));

import { GoogleSignInButton } from './GoogleSignInButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('GoogleSignInButton Turnstile protection', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.initiateGoogleAuth.mockReset().mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('disables Google authentication until Turnstile provides a token', async () => {
    await act(async () => {
      root.render(
        <GoogleSignInButton
          mode="login"
          turnstileToken={null}
        />,
      );
    });

    const button = container.querySelector('button');
    expect(button?.disabled).toBe(true);

    await act(async () => {
      button?.click();
    });

    expect(mocks.initiateGoogleAuth).not.toHaveBeenCalled();
  });

  it('passes the completed Turnstile token to Google OAuth initiation', async () => {
    await act(async () => {
      root.render(
        <GoogleSignInButton
          mode="login"
          turnstileToken="verified-turnstile-token"
        />,
      );
    });

    const button = container.querySelector('button');
    expect(button?.disabled).toBe(false);

    await act(async () => {
      button?.click();
    });

    expect(mocks.initiateGoogleAuth).toHaveBeenCalledWith(
      'login',
      undefined,
      undefined,
      'verified-turnstile-token',
    );
  });
});
