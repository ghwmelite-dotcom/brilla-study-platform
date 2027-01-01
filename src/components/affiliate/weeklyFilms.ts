import { daysTo, displayDate, type Schedule } from '../../../shared/calendar'
import tracks from './weeklyTracks.json'
import approvals from './weeklyQuotes.json'
import type { Film } from './promoKit'

export type Track = keyof typeof tracks
export type Quote = { quote: string; role: string; from: string; through: string }
export type Story = {
  track: Track
  week: string
  badge: string
  headline: string
  lines: string[]
  choices?: string[]
  correct?: number
  solution?: string
  byline?: string
}
export type WeeklyFilm = Film & { story: Story }
const day = 86400000
const anchor = Date.UTC(2026,11,28) // Monday in Accra
const mod = (n:number,m:number) => ((n % m)+m)%m
const iso = (ms:number) => new Date(ms).toISOString().slice(0,10)
export function weekOf(today:string) {
  const number = Math.floor((Date.parse(today)-anchor)/(7*day))
  const monday = anchor+number*7*day
  return {number, start:iso(monday), end:iso(monday+6*day), next:iso(monday+7*day)}
}

function countdown(track:Track,today:string,schedules:Schedule[]) {
  const row = schedules.find(item=>item.exam===track)
  if(!row || row.confirmed!==true || !row.end || row.end<row.start ||
    !/^https:\/\/(www\.)?(waecgh\.org|ges\.gov\.gh)\//i.test(row.source)) return ''
  const days=daysTo(row.start,today)
  if(!Number.isInteger(days)||days<1||days>365) return ''
  return days+' '+(days===1?'day':'days')+' to '+track.toUpperCase()+' · As of '+displayDate(today)
}

type Puzzle = [string,string,string,number,number,number,string,string]
function puzzle(track:'bece'|'wassce'|'nsmq', serial:number):Puzzle {
  const type = mod(serial,4)
  const n = mod(Math.floor(serial/4)+(track==='bece'?0:track==='wassce'?5:9),40)
  const a = n+8
  const b = n%7+2
  if(track==='bece') {
    switch(type) {
      case 0: return ['Maths','Percentage check','What is 25% of '+(a*4)+'?',a,a+1,a*2,'25% is one quarter.',a*4+' ÷ 4 = '+a]
      case 1: return ['Maths','The missing number',a+', '+(a+b)+', '+(a+2*b)+', …   Add the same amount.',a+3*b,a+3*b+1,a+2*b+1,'Add '+b+' at each step.',(a+2*b)+' + '+b+' = '+(a+3*b)]
      case 2: return ['Maths','At the bookshop',b+' books cost GH₵'+a*b+'. How many cedis for one?',a,a+b,a*b,'Divide the price by the quantity.',a*b+' ÷ '+b+' = '+a]
      default: return ['Maths','Around the pitch','A rectangle is '+a+' m by '+b+' m. Perimeter in metres?',2*(a+b),a+b,2*a+b,'Add the length and width, then double.','2 × ('+a+' + '+b+') = '+2*(a+b)]
    }
  }
  if(track==='wassce') {
    switch(type) {
      case 0:return ['Core Maths','Find x',b+'x + '+(b+1)+' = '+(b*a+b+1),a,a+1,a-1,'Subtract '+(b+1)+' from both sides.',b+'x = '+a*b+'   →   x = '+a]
      case 1:return ['Core Maths','Two unknowns','x + y = '+(a+b)+'     x − y = '+(a-b)+'     Find x.',a,a*2,b,'Add to eliminate y.','2x = '+(a*2)+'   →   x = '+a]
      case 2:return ['Core Maths','Find the gradient','A line passes through (0, '+b+') and (2, '+(2*a+b)+').',a,2*a,a+b,'Divide the rise by the run.',(2*a)+' ÷ 2 = '+a]
      default:return ['Core Maths','Intercept check','y = '+b+'x + '+a+'. What is y when x = 0?',a,0,b,'Put zero in place of x.',b+' × 0 + '+a+' = '+a]
    }
  }
  switch(type) {
    case 0:return ['Physics','Speed round',a*b+' metres in '+b+' seconds. Average speed in m/s?',a,a+b,a*b,'Speed = distance ÷ time.',a*b+' ÷ '+b+' = '+a]
    case 1:return ['Physics','Find the net force',a+' kg accelerates at '+b+' m/s². Force in newtons?',a*b,a+b,a*b+1,'Force = mass × acceleration.',a+' × '+b+' = '+a*b]
    case 2:return ['Physics','The resistor','Voltage = '+a*b+' V. Current = '+b+' A. Resistance in ohms?',a,a+b,a*b,'Resistance = voltage ÷ current.',a*b+' ÷ '+b+' = '+a]
    default:return ['Physics','Power check',a*b+' joules in '+b+' seconds. Power in watts?',a,a+b,a*b,'Power = energy ÷ time.',a*b+' ÷ '+b+' = '+a]
  }
}

const tours = [
  ['Free practice','Find a starting point','Choose your exam','Pick a subject','Start the 10-question check'],
  ['Study Coach','Plan your week','Pick your subjects','Set your study time','Review your weekly plan'],
  ['Revision','Unstick a difficult topic','Open the revision library','Choose a topic','Try the worked example'],
  ['Exam calendar','Plan around the exam','Open the exam timetable','Choose BECE or WASSCE','Check the source and dates'],
  ['Practice report','Know what to revisit','Finish the free check','Review your score','Choose a topic to practise'],
  ['Study Coach','Make time for revision','Choose a subject','Plan a short session','Add a calendar reminder'],
  ['Video revision','Pause before the answer','Open a video revision lesson','Try the question first','Compare the worked solution'],
  ['Free practice','Try a new subject','Open the readiness check','Switch to another subject','Review your results'],
]
const seasons = [
  ['Fresh start','Set your first goal'],['February focus','Build a study habit'],['March momentum','Sharpen your recall'],
  ['April revision','Practise under time'],['May focus','Make every minute count'],['Halfway check','Reset your revision plan'],
  ['July practice','Try a different subject'],['August refresher','Keep the basics sharp'],['September reset','Build a weekly routine'],
  ['October challenge','Test your speed'],['November revision','Tackle a tricky topic'],['Year-end check','See how far you’ve come'],
]
const missions = [
  ['Pick one hard topic','Try 10 free questions','Rework each mistake'],
  ['Choose a study partner','Take the same test','Explain one answer each'],
  ['Start a short timer','Try the questions solo','Redo them without a timer'],
  ['Choose a new subject','Write down your score','Plan your next session'],
  ['Review an old mistake','Explain it out loud','Try a fresh question'],
]

export function weeklyFilms(today:string, schedules:Schedule[], records:Quote[]=approvals):WeeklyFilm[] {
  const {number, start:week, end}=weekOf(today)
  const result:WeeklyFilm[]=[]
  function add(exam:string,subject:string,hook:string,story:Story,answer='') {
    const audio=tracks[story.track]
    result.push({...audio,exam,subject,hook,story,answer,key:'weekly-'+story.track})
  }
  for (const [i,track] of (['bece','wassce','nsmq'] as const).entries()) {
    const [subject,headline,question,answer,bad1,bad2,why,solution]=puzzle(track,number+i)
    const correct=mod(number+2*i+1,3)
    const choices=[String(bad1),String(bad2)]
    choices.splice(correct,0,String(answer))
    const date=countdown(track,today,schedules)
    add(track.toUpperCase(),subject,(date?date+' · ':'')+headline+' — '+question,
      {track,week,badge:date || (track==='nsmq'?'Beat the clock':'Exam practice'),headline,choices,correct,
       lines:[question,why],solution},String(answer))
  }
  const [subject,headline,...steps]=tours[mod(number,tours.length)]
  add('Demo',subject,headline+' with Brilla Prep.',{track:'tour',week,badge:'How it works',headline,lines:steps})
  const [theme,title]=seasons[Number(end.slice(5,7))-1]
  const plan=missions[mod(number,missions.length)]
  add('Seasonal',theme,theme+' · '+title+'. '+plan.join('. ')+'.',{track:'season',week,badge:theme,headline:title,lines:plan})
  for(const record of records) {
    if(!['Teacher','Tutor','Parent','Adult learner'].includes(record.role) || !/^\d{4}-\d\d-\d\d$/.test(record.from)
       || !/^\d{4}-\d\d-\d\d$/.test(record.through) || !(record.from<=today && today<=record.through)
       || !(daysTo(record.through,record.from)<=90) || record.quote.length<10 || record.quote.length>100)continue
    add('Story',record.role,'“'+record.quote+'” — '+record.role,
      {track:'quote',week,badge:'In their words',headline:record.quote,lines:[],byline:record.role})
    break
  }
  return result
}