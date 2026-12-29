export type PracticeWeek = { attempts: number; correct: number; days: number };
export type SubjectPulse = {
  subjectId: string;
  subject: string;
  attempts: number;
  correct: number;
  /** Latest distinct-item accuracy; null when evidence is too thin. Not an exam grade. */
  mastery: number | null;
  readiness: 'building' | 'practise' | 'steady' | 'strong';
};
export type StudyRecommendation = Pick<SubjectPulse, 'subjectId' | 'subject'> & {
  topicId: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  count: number;
  dueInDays: number;
};
export type StudyPulse = {
  week: PracticeWeek;
  previous: PracticeWeek;
  subjects: SubjectPulse[];
  recommendation: StudyRecommendation | null;
};
