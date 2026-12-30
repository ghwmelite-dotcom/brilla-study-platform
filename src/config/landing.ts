import rates from './affiliate-tiers.json';
// Landing page configuration
// Centralized values for easy updates

export const SITE_CONFIG = {
  name: 'Brilla Prep',
  tagline: 'Prepare. Excel. Succeed.',
  supportEmail: 'support@brillaprep.org',
};

export const TRIAL_CONFIG = {
  days: 14,
  label: '14-Day Free Trial',
  shortLabel: '14 Days FREE!',
};

export const PRICING_CONFIG = {
  currency: 'GHS',
  plans: {
    free: {
      name: 'Free',
      monthlyPrice: 0,
      yearlyPrice: 0,
      yearlyDiscount: 0,
    },
    student: {
      name: 'Student',
      monthlyPrice: 50,
      yearlyPrice: 480,
      yearlyDiscount: 20, // percentage
    },
    teacher: {
      name: 'School',
      monthlyPrice: 75,
      yearlyPrice: 720,
      yearlyDiscount: 20, // percentage
    },
  },
};


// Published rates mirror affiliate_tiers. Payment settlement uses the tier held
// before each conversion, then updates the tier for the next first payment.
const styles = [
  { icon: '🔰', color: 'from-emerald-700 to-green-800', tile: 'bg-green-100' },
  { icon: '⚔️', color: 'from-blue-700 to-indigo-800', tile: 'bg-blue-100' },
  { icon: '🛡️', color: 'from-purple-700 to-violet-800', tile: 'bg-purple-100' },
  { icon: '👑', color: 'from-amber-800 to-orange-800', tile: 'bg-amber-100' },
  { icon: '💎', color: 'from-pink-700 to-rose-800', tile: 'bg-pink-100' },
];

export const AFFILIATE_CONFIG = {
  minCommission: Math.min(...rates.map(t => t.rate)),
  maxCommission: Math.max(...rates.map(t => t.rate)),
  tiers: rates.map((tier, index) => ({ ...tier, ...styles[index] })),
};
export const commissionRange = `${AFFILIATE_CONFIG.minCommission}%–${AFFILIATE_CONFIG.maxCommission}%`;

export function formatRefRange(minRefs: number, maxRefs: number | null): string {
  return maxRefs === null ? `${minRefs}+` : `${minRefs}–${maxRefs}`;
}

export function tierAfter(conversions: number, teacher = false) {
  const credits = teacher ? Math.floor(conversions * 1.5) : conversions;
  return AFFILIATE_CONFIG.tiers.find(t =>
    credits >= t.minRefs && (t.maxRefs === null || credits <= t.maxRefs)
  )!;
}

export function estimateCommission(count: number, amountGhs: number, teacher = false) {
  const payment = Math.round(amountGhs * 100);
  const pesewas = (prior: number) => Math.round(payment * (tierAfter(prior, teacher).rate / 100));
  let total = 0;
  for (let prior = 0; prior < count; prior++) total += pesewas(prior);
  return { total: total / 100, next: pesewas(count) / 100, tier: tierAfter(count, teacher) };
}

// Animation timing constants
export const ANIMATION_CONFIG = {
  typewriter: {
    typingSpeed: { min: 70, max: 130 }, // ms per character
    deletingSpeed: 45, // ms per character
    pauseAfterWord: 2200, // ms
    pauseBeforeNextWord: 400, // ms
  },
  parallax: {
    throttleMs: 16, // ~60fps
    intensity: 0.02,
  },
  particles: {
    count: 50,
    sizeRange: { min: 2, max: 6 },
    durationRange: { min: 10, max: 20 },
  },
};
