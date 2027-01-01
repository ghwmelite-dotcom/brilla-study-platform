// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Pricing from '../Pricing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  authenticated: true,
  checkoutReady: true,
  subscription: { status: 'free', currentPlan: { id: 'tier_free' } },
  fetchPlans: vi.fn(async () => undefined),
  fetchStatus: vi.fn(async () => undefined),
  startTrial: vi.fn(async () => true),
  initializePayment: vi.fn(async () => null),
}));

vi.mock('@/stores/authStore', () => ({
  useAuthStore: () => ({
    user: { id: 'student_1', role: 'student' },
    isAuthenticated: mocks.authenticated,
  }),
}));

vi.mock('@/stores/subscriptionStore', () => ({
  useSubscriptionStore: () => ({
    plans: [
      {
        id: 'tier_student_yearly',
        name: 'Student Yearly',
        description: 'Full access for students - yearly billing (save 20%)',
        userType: 'student',
        priceMonthly: null,
        priceYearly: 480,
        features: ['unlimited_questions'],
        aiGradingQuota: -1,
        isActive: true,
      },
      {
        id: 'tier_student_monthly',
        name: 'Student Monthly',
        description: 'Full access for students - monthly billing',
        userType: 'student',
        priceMonthly: 50,
        flexibleMonths: mocks.checkoutReady,
        priceYearly: null,
        features: ['unlimited_questions'],
        aiGradingQuota: 50,
        isActive: true,
      },
    ],
    subscriptionStatus: mocks.subscription,
    trialStatus: null,
    fetchPlans: mocks.fetchPlans,
    fetchStatus: mocks.fetchStatus,
    startTrial: mocks.startTrial,
    initializePayment: mocks.initializePayment,
  }),
}));

function Destination() {
  const { pathname, search } = useLocation();
  return <output>{pathname}{search}</output>;
}

describe('Pricing', () => {
  let container: HTMLDivElement;
  let root: Root;

  async function renderPricing() {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <Pricing />
          <Destination />
        </MemoryRouter>,
      );
    });
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    mocks.authenticated = true;
    mocks.checkoutReady = true;
    mocks.subscription = { status: 'free', currentPlan: { id: 'tier_free' } };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await renderPricing();
  });

  it('disables new and existing student checkout buttons if payment configuration is missing', async () => {
    mocks.checkoutReady = false;
    await renderPricing();
    const buttons = Array.from(container.querySelectorAll('button')).filter(b => /checkout unavailable/i.test(b.textContent ?? ''));
    expect(buttons).toHaveLength(3);
    for (const button of buttons) expect(button.disabled).toBe(true);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it.each([
    ['tier_student_monthly', 'Student Monthly'],
    ['tier_student_yearly', 'Student Yearly'],
  ])('marks only the purchased tier %s and prevents repeat checkout', async (id, name) => {
    mocks.subscription = { status: 'active', currentPlan: { id } };
    await renderPricing();
    expect(container.textContent?.match(/Current Plan/g)).toHaveLength(1);
    const heading = Array.from(container.querySelectorAll('h3')).find(h => h.textContent === name);
    expect(heading?.closest('.rounded-2xl')?.textContent).toContain('Current Plan');
    expect(container.textContent).not.toContain('Continue to checkout');
    expect(container.textContent).not.toContain('Renew Subscription');
  });

  it.each([
    ['active', true], ['expired', true], ['trial', true], ['active', false],
  ] as const)('does not guess a current plan for %s (authenticated: %s)', async (status, authenticated) => {
    mocks.authenticated = authenticated;
    mocks.subscription = { status, currentPlan: { id: authenticated ? 'unlisted' : 'tier_student_monthly' } };
    await renderPricing();
    expect(container.textContent).not.toContain('Current Plan');
    if (status === 'trial') expect(container.textContent).toContain('On Trial');
  });

  it.each([
    ['Create a free account', '/register'],
    ['Register to choose for Student Monthly', '/register?plan=tier_student_monthly'],
    ['Register to choose for Student Yearly', '/register?plan=tier_student_yearly'],
  ])('routes guests via registration: %s', async (label, path) => {
    mocks.authenticated = false;
    await renderPricing();
    expect(container.textContent).not.toContain('Start Free Trial');
    expect(container.textContent).not.toContain('Current Plan');
    const button = Array.from(container.querySelectorAll('button')).find(b => b.textContent === label);
    await act(async () => button?.click());
    expect(container.querySelector('output')?.textContent).toBe(path);
    expect(mocks.startTrial).not.toHaveBeenCalled();
    expect(mocks.initializePayment).not.toHaveBeenCalled();
  });

  it('explains daily limits, the trial and upfront savings without starting anything', () => {
    expect(container.textContent).toContain('10 questions a day in core subjects');
    expect(container.textContent).toContain('14 days, once per account');
    expect(container.textContent).toContain('Save 120 GHS vs 12 monthly payments');
    expect(container.textContent).toContain('No automatic charges');
    expect(mocks.startTrial).not.toHaveBeenCalled();
    expect(mocks.initializePayment).not.toHaveBeenCalled();
  });

  it('offers manual renewal only after expiry and waits for an explicit plan selection', async () => {
    mocks.subscription = { status: 'expired', currentPlan: { id: 'tier_free' } };
    await renderPricing();
    const buttons = Array.from(container.querySelectorAll('button')).filter(b => b.textContent?.includes('Renew Subscription'));
    expect(buttons).toHaveLength(2);
    expect(mocks.initializePayment).not.toHaveBeenCalled();
    await act(async () => buttons[1].click());
    expect(mocks.initializePayment).toHaveBeenCalledWith('tier_student_monthly', 'monthly');
  });

  it('shows each premium product at its configured non-zero price and billing cycle', () => {
    expect(container.textContent?.match(/Current Plan/g)).toHaveLength(1);
    expect(container.textContent).toContain('480');
    expect(container.textContent).toContain('/year');
    expect(container.textContent).toContain('50');
    expect(container.textContent).toContain('/month');
  });

  it('quotes the exact prepaid term, awards at five, and offers the cheaper annual option', async () => {
    const box=container.querySelector('#study-term')!;
    const click=async(selector:string)=>act(async()=>box.querySelector<HTMLButtonElement>(selector)!.click());
    await click('[aria-label="One less month"]');
    expect(box.textContent).toContain('No gift at 4 months');
    await click('[aria-label="One more month"]');
    expect(box.textContent).toContain('One free calculator included');
    expect(box.textContent).toContain('GH₵250');
    expect(mocks.initializePayment).not.toHaveBeenCalled();
    await click('.term-go');
    expect(mocks.initializePayment).toHaveBeenCalledWith('tier_student_monthly','prepaid',5,25000);
    await click('[aria-label="9 months"]');
    await click('[aria-label="One more month"]');
    expect(box.textContent).toContain('Save GH₵20 with 12 months');
    await click('[aria-label="12 months"]');
    await click('.term-go');
    expect(mocks.initializePayment).toHaveBeenLastCalledWith('tier_student_yearly','yearly',undefined,48000);
  });

  it('checks out the yearly product using its own yearly billing cycle', async () => {
    const buttons = Array.from(container.querySelectorAll('button')).filter(
      (button) => button.textContent?.includes('Continue to checkout'),
    );

    await act(async () => buttons[0]?.click());

    expect(mocks.initializePayment).toHaveBeenCalledWith('tier_student_yearly', 'yearly');
  });

  it('checks out the monthly product using its own monthly billing cycle', async () => {
    const buttons = Array.from(container.querySelectorAll('button')).filter(
      (button) => button.textContent?.includes('Continue to checkout'),
    );

    await act(async () => buttons[1]?.click());

    expect(mocks.initializePayment).toHaveBeenCalledWith('tier_student_monthly', 'monthly');
  });
});
