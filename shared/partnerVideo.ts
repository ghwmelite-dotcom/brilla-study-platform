// A short public creative ID keeps QR codes legible after social recompression.
export const videoKinds = {
  practice:'Free practice',soil:'BECE · Soil',turn:'WASSCE · Angles',bond:'NSMQ · Bonding',
  bece:'BECE Maths',wassce:'WASSCE Core Maths',nsmq:'NSMQ Physics',
  tour:'Product demo',season:'Study challenge',quote:'Community story',
}
export function validVideo(value:unknown, now=Date.now()):value is string {
  if(typeof value!=='string'||value.length>20)return false
  if(/^(practice|soil|turn|bond)$/.test(value))return true
  const parts=/^(bece|wassce|nsmq|tour|season|quote)-(\d{4}-\d\d-\d\d)$/.exec(value)
  if(!parts)return false
  const monday=new Date(parts[2])
  return monday.getUTCDay()===1 && monday.toISOString().slice(0,10)===parts[2] &&
    parts[2]>='2026-12-28' && +monday<=now
}
export function videoTitle(id:string) {
  const kind=id.split('-')[0] as keyof typeof videoKinds
  const name=videoKinds[kind]||'Video'
  if(kind===id)return name+' · Year-round'
  const date=new Date(id.slice(kind.length+1))
  return name+' · '+date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
}
export type VideoRow={video:string;visits:number;signups:number;paid:number}
export type VideoReport={rows:VideoRow[];untagged:number;enabled:boolean;emailEnabled?:boolean;emailEligible?:boolean}
export function visitReceipt(search:string){
  const value=new URLSearchParams(search).get('visit')
  return value && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)?value:undefined
}
