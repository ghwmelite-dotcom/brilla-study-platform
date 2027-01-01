import catalog from './promoCatalog.json'
import type { AffiliateProfile } from '@/types'

export const films = catalog
import type {Story} from './weeklyFilms'
export type Film = typeof films[number] & {story?:Story}
export type Promo = Film & { code: string; link: string; paid: boolean; path: string; caption: string }

export function partnerPromo(film: Film, profile: Pick<AffiliateProfile,'referralCode'|'referralLink'>, paid: boolean): Promo | null {
  const code = profile.referralCode
  if (!/^[A-Z0-9]{6,10}$/.test(code)) return null
  const base = 'https://brillaprep.org/ref/' + code
  if (![base, base.replace('://', '://www.')].includes(profile.referralLink)) return null
  const video=film.story ? film.story.track+'-'+film.story.week : film.key
  const link=base+'?v='+video
  const intro = paid ? 'Ad • Paid partnership with Brilla Prep. I may earn commission.' :
    'Ad • I may earn commission if you subscribe through my link or code.'
  const tags = film.key === 'practice' || (film.story && !film.story.choices) ? '#BECE #WASSCE #NSMQ' : '#' + film.exam + ' #' + film.subject.replace(/ /g, '')
  const caption = [intro, film.hook,
    'Sign up through ' + link + ' or enter my code ' + code + '.',
    'Try 10 free questions at brillaprep.org/readiness.', tags + ' #BrillaPrep #Ghana'].join('\n')
  return {...film, code, link, paid, caption, path:film.story ? '/partner-films/weekly/'+film.story.track : '/partner-films/v1/' + film.key}
}

export async function checkedSource(blob: Blob, film: Film) {
  if (blob.size !== film.bytes) throw Error('Incomplete video')
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  if (Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join('') !== film.digest)
    throw Error('Unexpected video')
  return blob
}