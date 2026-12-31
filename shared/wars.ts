export const warsStart='2027-01-01'
export const warsEnd='2027-01-30'
const ms=86400000
export const warsDay=(date:string)=>{
  const diff=(Date.parse(date)-Date.parse(warsStart))/ms
  return date>=warsStart&&date<=warsEnd&&Number.isInteger(diff)&&new Date(date).toISOString().slice(0,10)===date?diff+1:0
}
export const warsExams=['BECE','NSMQ','WASSCE'] as const
export const subjectSlug=(subject:string)=>subject.toLowerCase().replace(/ /g,'-')
export const challengeRoute=(exam:string,subject:string)=>'/challenge/'+exam.toLowerCase()+'/'+subjectSlug(subject)
export function targetScore(value:string|null){
  return value!==null&&/^[0-5]$/.test(value)?Number(value):undefined
}

export function warsWeeks(today:string){
  const weeks:{start:string,end:string,closed:boolean}[]=[]
  for(let start=warsStart;start<=warsEnd&&start<=today;){
    const sunday=new Date(Date.parse(start)+(7-new Date(start).getUTCDay())%7*ms).toISOString().slice(0,10)
    const end=sunday>warsEnd?warsEnd:sunday
    weeks.unshift({start,end,closed:today>end})
    start=new Date(Date.parse(end)+ms).toISOString().slice(0,10)
  }
  return weeks
}
