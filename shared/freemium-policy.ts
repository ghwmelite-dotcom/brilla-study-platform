export const CORE_SUBJECTS: Readonly<Record<string, readonly string[]>> = {
  bece: ['mathematics', 'english-language', 'integrated-science', 'social-studies'],
  wassce: ['core-mathematics', 'english-language', 'integrated-science', 'social-studies'],
  nsmq: ['mathematics', 'physics', 'chemistry', 'biology'],
};

export const INTERNATIONAL_FREE_EXAMS = [
  'igcse',
  'cambridge-as',
  'cambridge-a-level',
  'edexcel-igcse',
  'edexcel-as',
  'edexcel-a-level',
] as const;

const INTERNATIONAL_EXAMS = new Set<string>(INTERNATIONAL_FREE_EXAMS);
export const WASSCE_CATALOGUE: ReadonlyMap<string, string> = new Map([
  ['core-mathematics-wassce', 'core-mathematics'],
  ['english-wassce', 'english-language'],
  ['integrated-science-wassce', 'integrated-science'],
  ['social-studies-wassce', 'social-studies'],
]);

export function isFreeSubject(examType: string, subjectSlug: string): boolean {
  if (typeof examType !== 'string' || typeof subjectSlug !== 'string') return false;
  const normalizedExam = examType.trim().toLowerCase();
  const normalizedSlug = subjectSlug.trim().toLowerCase();
  if (!normalizedExam || !normalizedSlug) return false;
  const coreSubjects = CORE_SUBJECTS[normalizedExam];
  if (!coreSubjects) return INTERNATIONAL_EXAMS.has(normalizedExam);

  const examPrefix = `${normalizedExam}-`;
  const canonicalSlug = normalizedSlug.startsWith(examPrefix)
    ? normalizedSlug.slice(examPrefix.length)
    : normalizedSlug;
  const alias = normalizedExam === 'wassce' ? WASSCE_CATALOGUE.get(normalizedSlug) : undefined;
  return coreSubjects.includes(alias ?? canonicalSlug);
}
