import type { PracticeWeek, StudyPulse, StudyRecommendation, SubjectPulse } from '../../shared/studyPulse';
import { CORE_SUBJECTS, INTERNATIONAL_FREE_EXAMS, isFreeSubject } from '../../shared/freemium-policy';
import { RECENT_EVIDENCE_DAYS } from './learning-evidence';
import { isPremiumUser } from './usage-limits';

const examSlugs = new Set<string>([...Object.keys(CORE_SUBJECTS), ...INTERNATIONAL_FREE_EXAMS]);
export function isPulseExam(value: unknown): value is string {
  return typeof value === 'string' && examSlugs.has(value);
}

// As in studyWeek, count the last answer for each question on each Ghana day.
// Compare two adjacent seven-day windows. No future, demo or other exam rows.
const history = `
  FROM question_attempts a
  JOIN practice_question_versions v ON v.attempt_id=a.id AND v.question_id=a.question_id
  JOIN subjects s ON s.id=v.subject_id AND s.is_active=1
  JOIN exam_types e ON e.id=s.exam_type_id AND e.is_active=1
  WHERE a.user_id=?1 AND e.slug=?2 AND coalesce(v.exam_type_id,e.id)=e.id
    AND coalesce(a.is_demo_data,0)=0 AND a.is_correct IN (0,1)
    AND datetime(a.created_at)<=datetime(?3)`;

const weekly = `
  WITH daily AS (
    SELECT a.is_correct, date(a.created_at) day,
      row_number() OVER (PARTITION BY date(a.created_at),a.question_id
        ORDER BY datetime(a.created_at) DESC,a.rowid DESC) pos
    ${history} AND datetime(a.created_at)>=date(?3,'-13 days')
  )
  SELECT day>=date(?3,'-6 days') currentWeek, count(*) attempts,
    sum(is_correct) correct, count(DISTINCT day) days FROM daily WHERE pos=1 GROUP BY 1`;

// Preserve the snapshot subject even if an item has moved. A recommendation
// needs a current topic and counts distinct live stems, like practiceDraw.
const evidence = `
  WITH ranked AS (
    SELECT s.id subjectId,s.name subject,s.slug,v.topic_id topicId,a.is_correct,
      date(a.created_at) day,
      row_number() OVER (PARTITION BY a.question_id ORDER BY datetime(a.created_at) DESC,a.rowid DESC) pos
    ${history} AND datetime(a.created_at)>=datetime(?3,?4)
  ), topics_seen AS (
    SELECT subjectId,subject,slug,topicId,count(*) attempts,sum(is_correct) correct,
      cast(julianday(date(?3))-julianday(max(day)) AS INTEGER) age
    FROM ranked WHERE pos=1 GROUP BY subjectId,topicId
  )
  SELECT r.*, t.name topic, q.difficulty, count(DISTINCT lower(trim(q.question_text))) available
  FROM topics_seen r
  LEFT JOIN topics t ON t.id=r.topicId AND t.subject_id=r.subjectId
  LEFT JOIN questions q ON q.topic_id=t.id AND q.subject_id=t.subject_id
  GROUP BY r.subjectId,r.topicId,q.difficulty
  ORDER BY r.subjectId,r.topicId,q.difficulty`;

type Row = Pick<SubjectPulse,'subjectId'|'subject'|'attempts'|'correct'> & {
  slug: string;
  topicId: string | null;
  topic: string | null;
  age: number;
  difficulty: StudyRecommendation['difficulty'] | null;
  available: number;
};

function subjectSummary(rows: Row[]) {
  const subjects = new Map<string, SubjectPulse>();
  for (const [index, row] of rows.entries()) {
    const prev = rows[index - 1];
    // Evidence repeats for each available difficulty in a topic.
    if (prev?.subjectId === row.subjectId && prev.topicId === row.topicId) continue;
    const {subjectId,subject} = row;
    const entry: SubjectPulse = subjects.get(subjectId) ?? {
      subjectId, subject, attempts: 0, correct: 0, mastery: null, readiness: 'building',
    };
    entry.attempts += row.attempts;
    entry.correct += row.correct;
    subjects.set(subjectId,entry);
  }
  for (const item of subjects.values()) {
    if (item.attempts < 5) continue;
    const accuracy = 100 * item.correct / item.attempts;
    item.mastery = Math.round(accuracy);
    item.readiness = accuracy < 60 ? 'practise' : accuracy < 80 ? 'steady' : 'strong';
  }
  return [...subjects.values()].sort((a,b) => (a.mastery ?? 101) - (b.mastery ?? 101) || a.subject.localeCompare(b.subject));
}

const levels = ['easy','medium','hard','expert'];
function recommend(rows: Row[]): StudyRecommendation | null {
  // Start gently on weak evidence; require five distinct answers to advance.
  // Overdue topics come first, weakest first on ties. Prefer a nearby available
  // level over prescribing an empty set or a jump to expert.
  const candidates = rows.map(row => {
    const accuracy = row.correct / row.attempts;
    const tier = accuracy < .6 ? 0 : row.attempts < 5 || accuracy < .8 ? 1 : 2;
    const due = [1,3,7][tier] - row.age;
    const distance = Math.abs(levels.indexOf(row.difficulty ?? '') - tier);
    return {row,due,accuracy,distance};
  }).filter(({row}) => row.topicId && row.topic && row.available && row.difficulty && levels.includes(row.difficulty));
  candidates.sort((a,b) => a.due - b.due || a.accuracy - b.accuracy || a.distance - b.distance ||
    a.row.topicId!.localeCompare(b.row.topicId!) || levels.indexOf(a.row.difficulty!) - levels.indexOf(b.row.difficulty!));
  const best = candidates[0];
  if (!best) return null;
  const {subjectId,subject,topicId,topic,difficulty,available} = best.row;
  if (!topicId || !topic || !difficulty) return null;
  return {subjectId,subject,topicId,topic,difficulty,count: Math.min(5,available),dueInDays: Math.max(0,best.due)};
}

export async function studyPulse(db: D1Database, userId: string, exam: string): Promise<StudyPulse> {
  if (!userId || !isPulseExam(exam)) throw new Error('Invalid study scope');
  const now = new Date().toISOString();
  const [counts, topics] = await Promise.all([
    db.prepare(weekly).bind(userId,exam,now).all<PracticeWeek & {currentWeek:number}>(),
    db.prepare(evidence).bind(userId,exam,now,`-${RECENT_EVIDENCE_DAYS} days`).all<Row>(),
  ]);
  const period = (current: number): PracticeWeek => {
    const row = counts.results.find(item => item.currentWeek === current);
    return {attempts: row?.attempts ?? 0,correct: row?.correct ?? 0,days: row?.days ?? 0};
  };
  const free = topics.results.filter(row => isFreeSubject(exam,row.slug));
  const includePremium = free.length !== topics.results.length && await isPremiumUser(userId,db);
  return {
    week: period(1),previous: period(0),
    subjects: subjectSummary(topics.results),
    recommendation: recommend(includePremium ? topics.results : free),
  };
}
