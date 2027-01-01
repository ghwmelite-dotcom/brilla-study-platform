import { referral, visibleTopics, topicPath } from '../../shared/revisionTopics'

export function TopicLinks({guide,exam}: {guide?: string, exam?: string}) {
  const items = visibleTopics(import.meta.env.VITE_P101_GUIDES === 'true').filter(t => guide ? t.guide === guide : t.exam === exam)
  const track = exam ?? guide?.split('-')[0]?.toUpperCase()
  if (!track) return null
  return <nav aria-label="Topic lessons" className="my-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-slate-900">
    <h2 className="text-lg font-bold">Worked examples and practice</h2>
    {items.map(t => <a key={t.id} href={topicPath(t) + referral(location.search)}
      className="flex min-h-12 items-center justify-between gap-3 py-3 font-semibold text-emerald-800">
      <span className="underline">{t.name}</span><span className="shrink-0 text-sm">{t.video ? t.seconds + 's' : 'Practice'}</span>
    </a>)}
    <a className="inline-block py-3 font-bold text-emerald-800 underline" href={'/revision/videos/#' + track.toLowerCase()}>All {track} video lessons</a>
    <a className="block py-3 font-bold text-emerald-800 underline" href="/study-planner">Build a seven-day study plan</a>
    {track !== 'NSMQ' && <a className="block py-3 font-bold text-sky-900 underline" href="/telegram/">Try the daily quiz on Telegram</a>}
  </nav>
}
