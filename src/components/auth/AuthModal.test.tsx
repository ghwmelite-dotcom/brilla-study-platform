// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthModal } from './AuthModal';

const mocks = vi.hoisted(() => ({
  login: vi.fn(), clearError: vi.fn(), forgotPassword: vi.fn(),
}));
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => mocks }));
vi.mock('@/lib/api', () => ({ api: mocks }));
vi.mock('./PlanSelectionStep', () => ({
  PlanSelectionStep: ({ onSelectTier, onContinue }: { onSelectTier: (id: string) => void; onContinue: () => void }) =>
    <button onClick={() => { onSelectTier('tier_free'); onContinue(); }}>Choose free</button>,
}));
vi.mock('./ExamTypeSelector', () => ({ ExamTypeSelector: () => null }));
vi.mock('./GoogleSignInButton', () => ({
  GoogleSignInButton: ({ disabled, registrationData }: { disabled: boolean; registrationData?: { selectedTierId?: string } }) =>
    <button type="button" disabled={disabled} data-tier={registrationData?.selectedTierId}>Google</button>,
}));

it('guides students through free signup and resets dependent choices when backing up', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => run(0));
  vi.stubGlobal('turnstile', {
    render: (_element: HTMLElement, options: { callback: (token: string) => void }) => {
      options.callback('verified');
      return 'signup';
    },
    remove: vi.fn(),
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const click = (prefix: string) => act(async () => {
    Array.from(container.querySelectorAll('button')).find(button =>
      (button.getAttribute('aria-label') || button.textContent)?.trim().startsWith(prefix))!.click();
  });
  const back = () => click('Previous registration step');
  try {
    await act(async () => root.render(<AuthModal isOpen initialMode="register" onClose={vi.fn()} />));
    await click('Partner / Affiliate');
    await click('Official partner');
    expect(container.textContent).toContain('Partner registration');
    expect(container.textContent).not.toContain('School Name');
    expect(container.querySelector('[data-tier]')).toBeNull();
    await back();
    await click('Independent affiliate');
    expect(container.textContent).toContain('Affiliate registration');
    await back();
    await back();
    await click('Student');
    expect(container.textContent).toContain('Step 2 of 4');
    await click('Junior High');
    expect(container.textContent).toContain('Step 3 of 4');
    await click('Choose free');
    expect(container.textContent).toContain('Step 4 of 4 · JHS');
    expect(container.querySelector('[data-tier]')?.getAttribute('data-tier')).toBe('tier_free');
    await click('Create Account');
    expect(document.activeElement?.id.endsWith('name')).toBe(true);
    expect(container.querySelector('input[id$="referralCode"]')?.hasAttribute('aria-invalid')).toBe(false);
    const year = container.querySelector('select')!;
    act(() => { year.value = '2'; year.dispatchEvent(new Event('change', { bubbles: true })); });
    await back();
    await back();
    await click('International School');
    await click('Choose free');
    expect(container.querySelector('select')?.value).toBe('');
    await back();
    await back();
    await back();
    await click('Parent/Guardian');
    expect(container.querySelector('[data-tier]')).toBeNull();
    expect(container.textContent).not.toContain('School name is required');
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});

// jsdom does not implement native dialog focus containment or restoration.
beforeEach(() => {
  const proto = HTMLDialogElement.prototype;
  const original = { showModal: proto.showModal, close: proto.close };
  proto.showModal = function () { this.open = true; };
  proto.close = function () { this.open = false; };
  return () => { Object.assign(proto, original); };
});

it('refreshes single-use challenges after failures and supports email recovery without a password', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => run(0));
  const challenges: Array<(token: string) => void> = [];
  const remove = vi.fn();
  vi.stubGlobal('turnstile', {
    render: (_element: HTMLElement, options: { callback: (token: string) => void }) =>
      String(challenges.push(options.callback)),
    remove,
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const button = (label: string) => Array.from(container.querySelectorAll('button'))
    .find(b => b.textContent?.trim() === label)!;
  const click = async (label: string) => act(async () => button(label).click());
  const fill = (type: string, value: string) => {
    const input = container.querySelector<HTMLInputElement>(`input[type="${type}"]`)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const email = 'student@example.org';
  try {
    mocks.login.mockRejectedValue(new Error('Invalid email or password.'));
    const onClose = vi.fn();
    await act(async () => root.render(<AuthModal isOpen onClose={onClose} />));
    const dialog = container.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('h2'));
    expect(dialog.getAttribute('aria-labelledby')).toBe(document.activeElement?.id);
    expect(dialog.querySelector('button[aria-label="Close dialog"]')).toBeTruthy();
    act(() => challenges[0]('first'));
    await click('Sign In');
    const address = dialog.querySelector<HTMLInputElement>('input[type=email]')!;
    expect(document.activeElement).toBe(address);
    expect(address.labels?.[0].textContent?.trim()).toBe('Email Address');
    expect(address.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(address.getAttribute('aria-describedby')!)?.textContent).toBe('Email is required');
    act(() => {
      fill('email', email);
      fill('password', 'wrong-password');
    });
    await click('Sign In');
    expect(container.querySelector('[role=alert]')?.textContent).toBe('Invalid email or password.');
    expect(remove).toHaveBeenCalledWith('1');
    expect(button('Sign In').disabled).toBe(true);
    expect(button('Google').disabled).toBe(true);
    act(() => challenges[1]('fresh'));
    expect(button('Google').disabled).toBe(false);
    await click('Sign In');
    expect(mocks.login).toHaveBeenLastCalledWith(email, 'wrong-password', 'fresh');
    await click('Forgot password?');
    expect(container.querySelector('input[type=password]')).toBeNull();
    expect(button('Send reset link').disabled).toBe(true);
    mocks.forgotPassword.mockResolvedValueOnce({ success: false, error: 'Try later' })
      .mockResolvedValueOnce({ success: true });
    act(() => challenges[3]('reset'));
    await click('Send reset link');
    expect(container.querySelector('[role=alert]')?.textContent).toBe('Try later');
    act(() => challenges[4]('retry'));
    await click('Send reset link');
    expect(mocks.forgotPassword).toHaveBeenLastCalledWith(email, 'retry');
    expect(container.querySelector('[role=status]')?.textContent).toContain('Check your inbox');
    await click('Back to sign in');
    expect(container.querySelector<HTMLInputElement>('input[type=password]')?.value).toBe('');
    expect(button('Sign In').disabled).toBe(true);
    await click('Sign Up');
    expect(document.activeElement?.textContent).toBe('Create Account');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
