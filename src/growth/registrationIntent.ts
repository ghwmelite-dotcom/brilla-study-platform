import {visitReceipt} from '../../shared/partnerVideo'
// A pricing link can adjust the comparison view, never consent or start checkout.
export function studentPlan(search: string) {
  const plan = new URLSearchParams(search).get('plan');
  return plan === 'tier_student_yearly' || plan === 'tier_student_monthly' ? plan : null;
}

export function registrationSearch(search: string) {
  const params = new URLSearchParams({ register: 'true' });
  const partner = new URLSearchParams(search).get('affiliate');
  if (partner === 'true' || partner === 'official') params.set('affiliate',partner);
  const ref = new URLSearchParams(search).get('ref');
  if (ref) params.set('ref', ref);
  const visit=visitReceipt(search)
  if(ref && visit) params.set('visit',visit)
  const plan = studentPlan(search);
  if (plan) params.set('plan', plan);
  return '/?' + params;
}
