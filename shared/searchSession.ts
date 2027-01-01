export const searchSources=['organic','paid','campaign','other'] as const
export function validLanding(path:unknown):path is string{
 return typeof path==='string' && path.length<=160 &&
  /^\/(?:(?:readiness|bece-2027|wassce-2027|exam-timetable|nsmq|study-minute|pricing|tutors|about|schools|contact|editorial-standards|study-planner|telegram\/)|revision\/|formulas\/(?:(?:physics|mathematics|chemistry|biology)\/)?|science-practicals\/(?:biology|chemistry|physics)\/|revision\/(?:videos|(?:bece|wassce|nsmq)-[a-z0-9-]+)\/(?:[a-z0-9-]+\/)?)?$/.test(path)
}
export function searchSource(params:URLSearchParams,referrer:string){
 const source=params.get('utm_source')?.toLowerCase()
 const medium=params.get('utm_medium')?.toLowerCase()
 if(params.has('ref'))return 'other'
 if(['gclid','gbraid','wbraid'].some(k=>params.has(k))||/^(cpc|ppc|paid|paidsearch|paid_search|display)$/.test(medium||''))return 'paid'
 if(source||medium||params.has('utm_campaign'))return source==='google'&&medium==='organic'?'organic':'campaign'
 return /^https:\/\/(?:www\.)?google\.com(?:\.gh)?\//i.test(referrer)?'organic':'other'
}
