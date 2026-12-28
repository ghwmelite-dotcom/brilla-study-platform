import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Zap, Crown, Star, ArrowRight, Clock, Gift, Sparkles, Building2 } from 'lucide-react';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useAuthStore } from '@/stores/authStore';
import type { SubscriptionPlan } from '@/types';

type BillingCycle = 'monthly' | 'yearly';

// School seat packages (spec pricing table, migration 372). Purchases and
// first-time setup stay admin-led; school admins manage renewals from
// /school-admin (phase 2), everyone else gets the contact CTA.
const SCHOOL_PACKAGES = [
  { seats: 25, perSeat: 35, monthly: 875, yearly: 8750 },
  { seats: 50, perSeat: 30, monthly: 1500, yearly: 15000 },
  { seats: 100, perSeat: 25, monthly: 2500, yearly: 25000 },
  { seats: 250, perSeat: 20, monthly: 5000, yearly: 50000 },
];

import { AskParent } from '@/growth/Sponsor';
function getPlanBillingCycle(plan: SubscriptionPlan): BillingCycle {
  if (plan.priceYearly != null && plan.priceMonthly == null) {
    return 'yearly';
  }
  return 'monthly';
}

function getPlanPrice(plan: SubscriptionPlan): number | null {
  const billingCycle = getPlanBillingCycle(plan);
  const price = billingCycle === 'yearly' ? plan.priceYearly : plan.priceMonthly;
  return typeof price === 'number' && price > 0 ? price : null;
}

export default function Pricing() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const {
    plans,
    subscriptionStatus,
    error,
    trialStatus,
    fetchPlans,
    fetchStatus,
    startTrial,
    initializePayment,
  } = useSubscriptionStore();

  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    fetchPlans();
    if (isAuthenticated) {
      fetchStatus();
    }
  }, [fetchPlans, fetchStatus, isAuthenticated]);

  const handleStartTrial = async () => {
    if (!isAuthenticated) {
      navigate('/register?trial=true');
      return;
    }

    const success = await startTrial();
    if (success) {
      navigate('/dashboard');
    }
  };

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (!isAuthenticated) {
      navigate('/register?plan=' + plan.id);
      return;
    }

    const billingCycle = getPlanBillingCycle(plan);
    setSelectedPlan(plan.id);
    setIsProcessing(true);

    const result = await initializePayment(plan.id, billingCycle);

    if (result?.authorizationUrl) {
      // Redirect to Paystack checkout
      window.location.href = result.authorizationUrl;
    } else {
      setIsProcessing(false);
      setSelectedPlan(null);
    }
  };

  // Filter plans based on user role
  const userRole = user?.role || 'student';
  const filteredPlans = plans.filter(plan => {
    if (plan.id === 'tier_free') return true;
    return plan.userType === userRole;
  });

  const monthlyPlanPrice = filteredPlans.find(
    plan => getPlanBillingCycle(plan) === 'monthly' && getPlanPrice(plan) != null,
  )?.priceMonthly ?? null;

  const hasTrialAvailable = !trialStatus && subscriptionStatus?.status === 'free';
  const isOnTrial = isAuthenticated && subscriptionStatus?.status === 'trial';
  const isSubscribed = isAuthenticated && subscriptionStatus?.status === 'active';
  const currentPlanId = isSubscribed ? subscriptionStatus.currentPlan?.id : null;
  const isFree = isAuthenticated && subscriptionStatus?.status === 'free';
  const isRenewal = isAuthenticated && userRole === 'student' && subscriptionStatus?.status === 'expired';
  const expiry = isSubscribed && subscriptionStatus.expiresAt ? Date.parse(subscriptionStatus.expiresAt) : NaN;
  useEffect(() => {
    if (!Number.isFinite(expiry) || expiry <= Date.now()) return;
    const timer = window.setTimeout(() => void fetchStatus(), Math.min(expiry - Date.now() + 1000, 2_147_483_647));
    const refresh = () => { if (Date.now() >= expiry) void fetchStatus(); };
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [expiry, fetchStatus, subscriptionStatus]);

  // Early bird discount
  const discountPercent = trialStatus?.discountPercent || 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-neutral-900 mb-4">
            Choose Your Learning Journey
          </h1>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            {userRole !== 'student' ? 'Choose the plan that fits your needs.' :
              isSubscribed && Number.isFinite(expiry)
                ? `Your access expires on ${new Date(expiry).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Accra' })} GMT. Renew here after expiry. You will not be charged automatically.`
                : isRenewal ? 'Your student plan has expired. Choose a plan below to renew with a single payment.'
                : 'Student plans are one-time payments. Renew manually after expiry. No automatic charges.'}
          </p>

          {/* Trial Banner */}
          {hasTrialAvailable && (
            <div className="mt-8 inline-flex items-center gap-3 bg-gradient-to-r from-primary to-accent text-white px-6 py-3 rounded-full">
              <Gift className="w-5 h-5" />
              <span className="font-medium">Start your 14-day free trial today!</span>
              <button
                onClick={handleStartTrial}
                className="bg-white text-primary px-4 py-1.5 rounded-full text-sm font-semibold hover:bg-neutral-100 transition-colors"
              >
                Start Free Trial
              </button>
            </div>
          )}

          {/* Trial Status */}
          {isOnTrial && trialStatus && (
            <div className="mt-8 inline-flex items-center gap-3 bg-accent-100 text-accent-dark px-6 py-3 rounded-full">
              <Clock className="w-5 h-5" />
              <span className="font-medium">
                {trialStatus.daysRemaining} days left in your trial
              </span>
              {discountPercent > 0 && (
                <span className="bg-accent text-white px-3 py-1 rounded-full text-sm font-semibold">
                  {discountPercent}% OFF if you subscribe now!
                </span>
              )}
            </div>
          )}
        </div>

        {error && <p role="alert" className="mb-6 text-center text-red-700">{error}</p>}
        {location.hash==='#sponsor-options' && import.meta.env.VITE_SPONSOR_CHECKOUT_ENABLED==='true' && userRole==='student' && !isSubscribed && <p id="sponsor-options" className="mb-4 text-center">Choose “Ask a parent to pay” under a paid plan to create a private, one-time link. Share only with your sponsor.</p>}
        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {/* Free Tier */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 relative">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-5 h-5 text-neutral-400" />
                <h3 className="text-lg font-semibold text-neutral-900">Free</h3>
              </div>
              <p className="text-sm text-neutral-500">Get started with basic features</p>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline">
                <span className="text-4xl font-bold text-neutral-900">0</span>
                <span className="text-lg text-neutral-500 ml-1">GHS</span>
              </div>
              <p className="text-sm text-neutral-500 mt-1">Forever free</p>
            </div>

            <ul className="space-y-3 mb-8">
              {['Unlimited practice questions', 'Model answers', 'Basic analytics', 'Community access'].map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-neutral-600">
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            {(isFree || isOnTrial) && (
              <p className="w-full py-3 px-4 rounded-xl border border-neutral-300 text-neutral-700 font-medium text-center">
                {isOnTrial ? 'On Trial' : 'Current Plan'}
              </p>
            )}
          </div>

          {/* Premium Plans */}
          {filteredPlans
            .filter(plan => plan.id !== 'tier_free')
            .map((plan, index) => {
              const billingCycle = getPlanBillingCycle(plan);
              const price = getPlanPrice(plan);
              const monthlyEquivalent = billingCycle === 'yearly' && price != null
                ? Math.round(price / 12)
                : null;
              const savings = billingCycle === 'yearly' && price != null && monthlyPlanPrice != null
                ? Math.max(0, monthlyPlanPrice * 12 - price)
                : 0;
              const isPopular = billingCycle === 'yearly' || index === 0;
              const discountedPrice = discountPercent > 0 && price != null
                ? Math.round(price * (1 - discountPercent / 100))
                : price;

              return (
                <div
                  key={plan.id}
                  className={`bg-white rounded-2xl p-6 relative ${
                    isPopular
                      ? 'border-2 border-primary shadow-lg'
                      : 'border border-neutral-200'
                  }`}
                >
                  {isPopular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="bg-primary text-white text-sm font-medium px-4 py-1 rounded-full flex items-center gap-1">
                        <Star className="w-3.5 h-3.5" />
                        Most Popular
                      </span>
                    </div>
                  )}

                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-2">
                      <Crown className={`w-5 h-5 ${isPopular ? 'text-primary' : 'text-accent'}`} />
                      <h3 className="text-lg font-semibold text-neutral-900">{plan.name}</h3>
                    </div>
                    <p className="text-sm text-neutral-500">{plan.description}</p>
                  </div>

                  <div className="mb-6">
                    {discountPercent > 0 && price != null && (
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg text-neutral-400 line-through">{price} GHS</span>
                        <span className="bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full">
                          {discountPercent}% OFF
                        </span>
                      </div>
                    )}
                    {price != null ? (
                      <div className="flex items-baseline">
                        <span className="text-4xl font-bold text-neutral-900">
                          {discountPercent > 0 ? discountedPrice : price}
                        </span>
                        <span className="text-lg text-neutral-500 ml-1">GHS</span>
                        <span className="text-sm text-neutral-400 ml-2">
                          /{billingCycle === 'yearly' ? 'year' : 'month'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-lg font-semibold text-neutral-700">Price unavailable</p>
                    )}
                    {billingCycle === 'yearly' && monthlyEquivalent != null && (
                      <p className="text-sm text-neutral-500 mt-1">
                        {monthlyEquivalent} GHS/month
                        {savings > 0 && (
                          <span className="text-green-600 ml-2">Save {savings} GHS</span>
                        )}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-neutral-600">
                        <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span>{feature.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
                      </li>
                    ))}
                    {plan.aiGradingQuota === -1 ? (
                      <li className="flex items-center gap-2 text-sm text-neutral-600">
                        <Sparkles className="w-4 h-4 text-accent flex-shrink-0" />
                        <span className="font-medium">Unlimited AI Grading</span>
                      </li>
                    ) : plan.aiGradingQuota > 0 && (
                      <li className="flex items-center gap-2 text-sm text-neutral-600">
                        <Sparkles className="w-4 h-4 text-accent flex-shrink-0" />
                        <span>{plan.aiGradingQuota} AI Gradings/month</span>
                      </li>
                    )}
                  </ul>

                  {currentPlanId === plan.id && (
                    <p className="flex items-center justify-center gap-2 rounded-xl bg-primary-50 py-3 font-medium text-primary">
                      <Check aria-hidden="true" className="w-4 h-4" />
                      Current Plan
                    </p>
                  )}
                  {!isSubscribed && (
                    <button
                      onClick={() => handleSelectPlan(plan)}
                      disabled={isProcessing || price == null}
                      className={`w-full py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                        isPopular
                          ? 'bg-primary text-white hover:bg-primary-dark'
                          : 'bg-neutral-900 text-white hover:bg-neutral-800'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {isProcessing && selectedPlan === plan.id ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          {isRenewal ? 'Renew Subscription' : 'Get Started'}
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                  {isAuthenticated && userRole==='student' && !isSubscribed && price!=null && <AskParent plan={plan.id}/>}
                </div>
              );
            })}
        </div>

        {/* Schools & Institutions — seat packages (first purchase is
            admin-operated; school admins get a link to the self-serve
            /school-admin dashboard instead of the contact CTA). Prices mirror
            the tier_school_* rows from migration 372. */}
        <div className="mt-12">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 text-primary font-semibold mb-2">
              <Building2 className="w-5 h-5" />
              <span>For Schools & Institutions</span>
            </div>
            <h2 className="text-2xl font-bold text-neutral-900 mb-2">
              Student Seat Packages
            </h2>
            <p className="text-neutral-600 max-w-2xl mx-auto text-sm">
              Give every student premium access with one school code. Bulk seats, class
              management for your teachers, assessment tools, and priority onboarding support.
              Yearly packages are 10× the monthly price (2 months free).
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {SCHOOL_PACKAGES.map((pkg) => (
              <div
                key={pkg.seats}
                className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col"
              >
                <h3 className="text-lg font-semibold text-neutral-900 mb-1">
                  {pkg.seats} Seats
                </h3>
                <p className="text-sm text-neutral-500 mb-4">{pkg.perSeat} GHS per seat/month</p>
                <div className="flex items-baseline mb-1">
                  <span className="text-3xl font-bold text-neutral-900">
                    {pkg.monthly.toLocaleString()}
                  </span>
                  <span className="text-sm text-neutral-500 ml-1">GHS/month</span>
                </div>
                <p className="text-sm text-neutral-500 mb-6">
                  {pkg.yearly.toLocaleString()} GHS/year
                </p>
                <ul className="space-y-2 mb-6 flex-1">
                  {['All premium features per seat', 'One join code for the whole school', 'Admin-managed onboarding'].map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-neutral-600">
                      <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {user?.role === 'school_admin' ? (
                  <button
                    onClick={() => navigate('/school-admin')}
                    className="w-full py-2.5 px-4 rounded-xl bg-primary text-white font-medium hover:bg-primary-dark transition-colors text-center"
                  >
                    Manage your school package →
                  </button>
                ) : (
                  <a
                    href={`mailto:admissions@brillaprep.org?subject=School%20package%20(${pkg.seats}%20seats)`}
                    className="w-full py-2.5 px-4 rounded-xl border border-neutral-300 text-neutral-700 font-medium hover:bg-neutral-50 transition-colors text-center"
                  >
                    Enquire
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* 250+ / custom stays sales-led */}
          <div className="mt-6 bg-neutral-900 rounded-2xl p-8 text-white flex flex-col md:flex-row items-center gap-6 md:gap-10 max-w-6xl mx-auto">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center flex-shrink-0">
              <Building2 className="w-7 h-7 text-secondary" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h3 className="text-xl font-bold mb-2">Need 250+ seats or a custom package?</h3>
              <p className="text-white/70 text-sm max-w-2xl">
                Multi-school groups, district rollouts, and custom terms — tell us about your
                institution and we'll tailor a plan.
              </p>
            </div>
            <a
              href="mailto:admissions@brillaprep.org?subject=School%20plan%20enquiry%20(250%2B%20seats)"
              className="flex-shrink-0 bg-secondary text-neutral-900 px-6 py-3 rounded-xl font-semibold hover:bg-yellow-400 transition-colors"
            >
              Talk to Us
            </a>
          </div>
        </div>

        {/* FAQ or Additional Info */}
        <div className="mt-16 text-center">
          <h2 className="text-2xl font-bold text-neutral-900 mb-4">
            Why Choose Brilla Premium?
          </h2>
          <div className="grid md:grid-cols-3 gap-8 mt-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold text-neutral-900 mb-2">AI-Powered Grading</h3>
              <p className="text-sm text-neutral-600">
                Get instant, detailed feedback on your essays from our AI tutor
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-accent-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Crown className="w-6 h-6 text-accent" />
              </div>
              <h3 className="font-semibold text-neutral-900 mb-2">Advanced Analytics</h3>
              <p className="text-sm text-neutral-600">
                Track your progress with detailed performance insights
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Gift className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="font-semibold text-neutral-900 mb-2">Earn While You Learn</h3>
              <p className="text-sm text-neutral-600">
                Join our affiliate program and earn rewards for referrals
              </p>
            </div>
          </div>
        </div>

        {/* CTA for Affiliates */}
        <div className="mt-16 bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white text-center">
          <h2 className="text-2xl font-bold mb-4">Become a Brilla Ambassador</h2>
          <p className="text-white/90 mb-6 max-w-xl mx-auto">
            Refer friends to Brilla and earn up to 50% commission on every subscription.
            The more you share, the more you earn!
          </p>
          <button
            onClick={() => navigate('/affiliate')}
            className="bg-white text-primary px-8 py-3 rounded-xl font-semibold hover:bg-neutral-100 transition-colors"
          >
            Join Affiliate Program
          </button>
        </div>
      </div>
    </div>
  );
}
