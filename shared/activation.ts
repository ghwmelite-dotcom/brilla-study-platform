export const steps = ['arrived','engaged','first_answer','quiz_result','signup_open','signup_submit','limit','elective','plan','paper','essay','pricing','daily_start','daily_finish','share_intent','mission','preview','sponsor_interest','guide_start','question_share','report_created','wars_start','wars_finish','wars_share','wars_invited','wars_rematch','wars_practice'] as const;
export type Step = typeof steps[number];
export const entries = ['home','readiness','register','pricing','bece-2027','wassce-2027','exam-countdown','exam-timetable','school-wars','nsmq-challenge','bece-challenge','wassce-challenge','bece-guide','wassce-guide','other'] as const;
export const devices = ['small','large'] as const;
