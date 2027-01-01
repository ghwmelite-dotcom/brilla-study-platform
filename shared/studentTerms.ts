export const monthlyId = 'tier_student_monthly';
export const annualId = 'tier_student_yearly';
export const giftMinimum = 5;
export const studentRates = { monthly: 50, annual: 480 };
export function isFlexibleTerm(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 2 && value <= 11;
}
export function priceFor(months: number, rates = studentRates) {
  return months === 12 ? rates.annual : rates.monthly * months;
}
export const planAnswers = [
  ['How much does a Brilla Prep student subscription cost?', 'Choose 1 to 11 months at GH₵50 per month or a full year at GH₵480. Five months costs GH₵250 before any trial discount. Pay once and renew manually after expiry.'],
  ['Which plans include the calculator?', 'Prepay 5 or more months in one student purchase, including the annual plan, to get one free 2-in-1 foldable scientific calculator with an erasable LCD writing pad. Separate shorter purchases do not combine.'],
  ['How do I collect my calculator?', 'After payment is confirmed, open Pricing in your student account. Arrange pickup in Accra with Brilla Prep and show your collection code in person.'],
];
