import { StudyTerm } from '@/growth/StudyTerm';
import { CalculatorPickup } from '@/growth/CalculatorPickup';
import { monthlyId, annualId, planAnswers, studentRates, isFlexibleTerm } from '../../shared/studentTerms';
import { commissionRange } from '@/config/landing';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Zap, Crown, ArrowRight, Clock, Gift, Sparkles, Building2 } from 'lucide-react';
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

  const handleSelectPlan = async (plan: SubscriptionPlan, months?: number, total?: number) => {
    if (!isAuthenticated) {
      navigate('/register?plan=' + plan.id);
      return;
    }

    const billingCycle = getPlanBillingCycle(plan);
    setSelectedPlan(plan.id);
    setIsProcessing(true);

    const result = months && total
      ? await initializePayment(plan.id, isFlexibleTerm(months) ? 'prepaid' : billingCycle,
          isFlexibleTerm(months) ? months : undefined, Math.round(total * 100))
      : await initializePayment(plan.id, billingCycle);

    if (result?.authorizationUrl) {
      // Redirect to Paystack checkout
      window.location.href = result.authorizationUrl;
    } else {
      setIsProcessing(false);
      setSelectedPlan(null);
    }
  };

  // Filter plans based on user role
  const userRole = isAuthenticated ? user?.role || 'student' : 'student';
  const filteredPlans = plans.filter(plan => {
    if (plan.id === 'tier_free') return true;
    return plan.userType === userRole;
  });

  const monthlyPlanPrice = filteredPlans.find(
    plan => getPlanBillingCycle(plan) === 'monthly' && getPlanPrice(plan) != null,
  )?.priceMonthly ?? null;

  const monthly = filteredPlans.find(p=>p.id===monthlyId);
  const annual = filteredPlans.find(p=>p.id===annualId);
  const start = Number(new URLSearchParams(location.search).get('months'));
  const studentPaymentsUnavailable = isAuthenticated && userRole === 'student' && monthly?.flexibleMonths === false;
  const offerReady = Boolean(monthly?.flexibleMonths && monthly.priceMonthly && annual?.priceYearly);
  const hasTrialAvailable = isAuthenticated && !trialStatus && subscriptionStatus?.status === 'free';
  const isOnTrial = isAuthenticated && subscriptionStatus?.status === 'trial';
  const isSubscribed = isAuthenticated && subscriptionStatus?.status === 'active';
  const currentPlanId = isSubscribed ? subscriptionStatus.currentPlan?.id : null;
  const isFree = isAuthenticated && subscriptionStatus?.status === 'free';
  const canSelect = !isAuthenticated || isFree || isOnTrial || subscriptionStatus?.status === 'expired';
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-neutral-900 mb-4">
            {userRole === 'student' ? 'Compare student study plans' : 'Compare plans'}
          </h1>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            {userRole !== 'student' ? 'Choose the plan that fits your needs.' :
              isSubscribed && Number.isFinite(expiry)
                ? `Your access expires on ${new Date(expiry).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Accra' })} GMT. Renew here after expiry. You will not be charged automatically.`
                : isRenewal ? 'Your student plan has expired. Choose a plan below to renew with a single payment.'
                : 'Student plans are one-time payments. Renew manually after expiry. No automatic charges.'}
          </p>

          {/* Trial Banner */}
          {isAuthenticated && !subscriptionStatus && !error && <p role="status">Checking your plan…</p>}
          {hasTrialAvailable && (
            <div className="mt-6 inline-flex flex-wrap justify-center items-center gap-3 text-neutral-900">
              <Gift aria-hidden="true" className="w-5 h-5" />
              <span>Try all subjects for 14 days, once per account. No automatic payment.</span>
              <button
                onClick={handleStartTrial}
                className="bg-primary text-white px-4 py-3 rounded-xl font-semibold hover:bg-primary-dark"
              >
                Start Free Trial
              </button>
            </div>
          )}

          {/* Trial Status */}
          {isOnTrial && (
            <div className="mt-6 flex flex-wrap justify-center items-center gap-3 text-neutral-800">
              <Clock aria-hidden="true" className="w-5 h-5" />
              <span className="font-medium">On Trial{trialStatus && ` · ${trialStatus.daysRemaining} ${trialStatus.daysRemaining === 1 ? 'day' : 'days'} left`}</span>
              <span>Standard prices below. Check your final amount and any trial discount at checkout.</span>
            </div>
          )}
        </div>

        {error && <p role="alert" className="mb-6 text-center text-red-700">{error}</p>}
        {location.hash==='#sponsor-options' && import.meta.env.VITE_SPONSOR_CHECKOUT_ENABLED==='true' && userRole==='student' && !isSubscribed && <p id="sponsor-options" className="mb-4 text-center">Choose “Ask a parent to pay” under a paid plan to create a private, one-time link. Share only with your sponsor.</p>}
        {userRole==='student' && <>
          {isAuthenticated && <CalculatorPickup key={user?.id}/>}
          {canSelect && <StudyTerm start={start>=1 && start<=12 && Number.isInteger(start)?start:5}
            signedIn={isAuthenticated} busy={isProcessing} ready={!isAuthenticated || offerReady}
            rates={{monthly:monthly?.priceMonthly || studentRates.monthly,annual:annual?.priceYearly || studentRates.annual}}
            onSelect={(months,total)=>{
              if(!isAuthenticated){navigate('/?login=true&studyMonths='+months);return;}
              const plan=months===12?annual:monthly;
              if(plan && offerReady) void handleSelectPlan(plan,months,total);
            }}/>}
          <div className="max-w-3xl mx-auto mb-8 text-slate-800">
            <nav className="flex flex-wrap justify-center gap-3 my-4" aria-label="Science practical guides">
              {['Biology','Chemistry','Physics'].map(s=><a key={s} className="underline text-teal-800" href={'/science-practicals/'+s.toLowerCase()+'/'}>{s} practicals</a>)}
            </nav>
            {planAnswers.map(([q,a])=><details className="border-b py-3" key={q}><summary className="font-bold cursor-pointer">{q}</summary><p className="mt-2">{a}</p></details>)}
          </div>
        </>}
        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {/* Free Tier */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-5 h-5 text-neutral-400" />
                <h3 className="text-lg font-semibold text-neutral-900">Free</h3>
              </div>
              <p className="text-sm text-neutral-600">Build a daily practice habit</p>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline">
                <span className="text-4xl font-bold text-neutral-900">0</span>
                <span className="text-lg text-neutral-500 ml-1">GHS</span>
              </div>
              <p className="text-sm text-neutral-500 mt-1">Forever free</p>
            </div>

            <ul className="space-y-3 mb-8 flex-1">
              {['10 questions a day in core subjects', 'Past papers and mock exams count towards your limit', '10 AI chat interactions a day'].map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-neutral-600">
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            {!isAuthenticated && (
              <button onClick={() => navigate('/register')} className="w-full py-3 px-4 rounded-xl border border-neutral-300 text-neutral-900 font-medium hover:bg-neutral-50">
                Create a free account
              </button>
            )}
            {isFree && (
              <p className="w-full py-3 px-4 rounded-xl border border-neutral-300 text-neutral-700 font-medium text-center">
                Current Plan
              </p>
            )}
          </div>

          {/* Premium Plans */}
          {filteredPlans
            .filter(plan => plan.id !== 'tier_free')
            .map(plan => {
              const billingCycle = getPlanBillingCycle(plan);
              const price = getPlanPrice(plan);
              const monthlyEquivalent = billingCycle === 'yearly' && price != null
                ? Number((price / 12).toFixed(2))
                : null;
              const savings = billingCycle === 'yearly' && price != null && monthlyPlanPrice != null
                ? Number((monthlyPlanPrice * 12 - price).toFixed(2))
                : 0;
              const highlight = savings > 0;

              return (
                <div
                  key={plan.id}
                  className={`bg-white rounded-2xl p-6 flex flex-col ${
                    highlight
                      ? 'border-2 border-primary shadow-lg'
                      : 'border border-neutral-200'
                  }`}
                >
                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-2">
                      <Crown className="w-5 h-5 text-primary" />
                      <h3 className="text-lg font-semibold text-neutral-900">{plan.name}</h3>
                    </div>
                    <p className="text-sm text-neutral-600">{userRole !== 'student' ? plan.description :
                      billingCycle === 'yearly' ? 'Revise across the school year' : 'Focus on one month of exam prep'}</p>
                  </div>

                  <div className="mb-6">
                    {price != null ? (
                      <div className="flex items-baseline">
                        <span className="text-4xl font-bold text-neutral-900">
                          {price}
                        </span>
                        <span className="text-lg text-neutral-500 ml-1">GHS</span>
                        <span className="text-sm text-neutral-600 ml-2">
                          /{billingCycle === 'yearly' ? 'year' : 'month'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-lg font-semibold text-neutral-700">Price unavailable</p>
                    )}
                    {billingCycle === 'yearly' && monthlyEquivalent != null && (
                      <p className="text-sm text-neutral-500 mt-1">
                        About {monthlyEquivalent} GHS/month, paid upfront.
                        {savings > 0 && (
                          <span className="block text-green-700 font-semibold">Save {savings} GHS vs 12 monthly payments</span>
                        )}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.filter(feature => feature !== 'ai_grading' || !plan.aiGradingQuota).map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-neutral-600">
                        <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span>{feature === 'unlimited_questions' ? 'Unlimited questions across all subjects' :
                          feature.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())}</span>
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
                        <span>AI grading for {plan.aiGradingQuota} answers per month</span>
                      </li>
                    )}
                  </ul>

                  {plan.id===annualId && offerReady && <p className="text-sm font-semibold text-teal-800 mb-3">Includes one calculator for pickup in Accra</p>}
                  {currentPlanId === plan.id && (
                    <p className="flex items-center justify-center gap-2 rounded-xl bg-primary-50 py-3 font-medium text-primary">
                      <Check aria-hidden="true" className="w-4 h-4" />
                      Current Plan
                    </p>
                  )}
                  {canSelect && (
                    <button
                      onClick={() => handleSelectPlan(plan)}
                      disabled={isProcessing || price == null || studentPaymentsUnavailable}
                      className={`w-full py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                        highlight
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
                          {studentPaymentsUnavailable ? 'Checkout unavailable' : !isAuthenticated ? 'Register to choose' : isRenewal ? 'Renew Subscription' : 'Continue to checkout'}
                          <span className="sr-only"> for {plan.name}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                  {isAuthenticated && userRole==='student' && canSelect && !studentPaymentsUnavailable && price!=null && <AskParent plan={plan.id}/>}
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
            Earn {commissionRange} commission on each new referral’s first qualifying subscription payment. Your rate depends on your affiliate tier.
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
