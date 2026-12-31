import {challengeRoute,warsDay} from './wars'
// A shared MP4 has no reliable platform identity. Only the three distinct links do.
export const sources = { t:'tiktok', y:'youtube', i:'instagram', v:'video' } as const;
const tracks: Record<string,readonly [string,string,string]> = {
  bm:['BECE','Maths','Mathematics'], bs:['BECE','Science','Integrated Science'],
  be:['BECE','English','English Language'], bc:['BECE','Computing','Computing'],
  bd:['BECE','Social Studies','Social Studies'],
  nm:['NSMQ','Maths','Mathematics'], nc:['NSMQ','Chemistry','Chemistry'],
  np:['NSMQ','Physics','Physics'], nb:['NSMQ','Biology','Biology'],
  wm:['WASSCE','Core Maths','Mathematics'], ws:['WASSCE','Integrated Science','Integrated Science'],
  we:['WASSCE','English','English Language'], wd:['WASSCE','Social Studies','Social Studies'],
};
const slots=['0900','1300','1730'];
export function videoCode(day:string,exam:string,subject:string){
  const pair=Object.entries(tracks).find(([,t])=>t[0]===exam&&t[1]===subject);
  const slot=slots.indexOf(day.slice(11));
  if(!pair||slot<0||!/^20\d\d-\d\d-\d\d-\d{4}$/.test(day))return;
  return day.slice(2,10).replace(/-/g,'')+(slot+1)+pair[0];
}
export function decodeVideo(code:unknown){
  if(typeof code!=='string')return;
  const m=/^([tyiv])(\d\d)(\d\d)(\d\d)([123])([a-z]{2})$/.exec(code);
  if(!m||!Object.prototype.hasOwnProperty.call(tracks,m[6]))return;
  const date='20'+m[2]+'-'+m[3]+'-'+m[4];
  if(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return;
  const [exam,,subject]=tracks[m[6]];
  return {code,exam,subject,edition:date+'-'+slots[Number(m[5])-1],source:sources[m[1] as keyof typeof sources]};
}

export function videoDestination(path:string,search:string,allowChallenges=true,today=new Date().toISOString().slice(0,10)){
  const campaign=/^\/q\/c([tyiv]\d{7}[a-z]{2})\/?$/i.exec(path)
  const original=campaign?'/q/'+campaign[1]:path
  const link=decodeVideo(/^\/q\/([a-z0-9]+)\/?$/i.exec(original)?.[1].toLowerCase());
  if(!link)return;
  const params=new URLSearchParams({exam:link.exam,subject:link.subject,utm_source:link.source,utm_medium:'short_video',utm_campaign:'road_to_exam_day',utm_content:link.code});
  const ref=new URLSearchParams(search).get('ref');
  if(ref&&/^[a-z\d_-]{1,32}$/i.test(ref))params.set('ref',ref);
  const day=link.edition.slice(0,10)
  if(campaign && allowChallenges && warsDay(day) && day<=today){
    params.set('day',day)
    params.set('utm_campaign','school_wars_2027')
    return challengeRoute(link.exam,link.subject)+'?'+params
  }
  return '/readiness?'+params.toString();
}
