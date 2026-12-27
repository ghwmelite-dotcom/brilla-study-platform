export const steps = ['arrived','engaged','first_answer','quiz_result','signup_open','signup_submit','limit','elective','plan','paper','essay','pricing'] as const;
export type Step = typeof steps[number];
export const entries = ['home','readiness','register','pricing','other'] as const;
export const devices = ['small','large'] as const;
