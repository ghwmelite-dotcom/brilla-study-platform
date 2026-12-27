export const schoolExams = ['bece','wassce'] as const;
export type SchoolExam = typeof schoolExams[number];
export const isSchoolExam = (value:string):value is SchoolExam => value==='bece'||value==='wassce';
export type Paper = {subjectId:string; title:string; date:string};
export type Schedule = {
 exam:SchoolExam; start:string; end:string; confirmed:boolean; source:string; papers:Paper[]; revision:number;
};
export type Calendar = {schedules:Schedule[]; subjects:{id:string;name:string;exam:SchoolExam}[]};
export const baseline:Schedule[]=[
 {exam:'bece',start:'2027-05-05',end:'2027-05-12',confirmed:true,papers:[],revision:0,
 source:'https://waecgh.org/wp-content/uploads/2026/11/BECE-2027-PUBLIC-NOTICE.pdf#page=2'},
 {exam:'wassce',start:'2027-04-06',end:'',confirmed:false,papers:[],revision:0,
 source:'https://www.graphic.com.gh/news/general-news/shs-students-to-resume-classes-on-september-18.html'}
];
export const ghToday=()=>new Date().toISOString().slice(0,10);
export const daysTo=(date:string,today:string)=>(Date.parse(date)-Date.parse(today))/86400000;
export const displayDate=(date:string)=>new Date(date).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
function validDate(x:unknown):x is string{
 return typeof x==='string' && /^2027-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().startsWith(x);
}
export function validateSchedule(raw:unknown,subjects:Set<string>):Schedule|null{
 if(!raw||typeof raw!=='object')return null;
 const {exam,start,end,confirmed,source,papers,revision}=raw as Schedule;
 if(!isSchoolExam(exam)||!validDate(start)||typeof confirmed!=='boolean'||!Number.isSafeInteger(revision)||revision<0||
   (end!==''&&(!validDate(end)||end<start))||(confirmed&&!end)||typeof source!=='string'||source.length>500||
   !Array.isArray(papers)||papers.length>250||(!confirmed&&papers.length))return null;
 try{
  const u=new URL(source);
  if(u.protocol!=='https:'||u.username||u.password||u.port||
   !['waecgh.org','ges.gov.gh',...confirmed?[]:['graphic.com.gh','myjoyonline.com']].includes(u.hostname.replace(/^www\./,'')))return null;
 }catch{return null}
 const seen=new Set<string>();
 const clean:Paper[]=[];
 for(const p of papers){
  if(!p||!subjects.has(p.subjectId)||typeof p.title!=='string'||!p.title.trim()||p.title.length>100||
   !validDate(p.date)||p.date<start||p.date>end)return null;
  const key=p.subjectId+':'+p.title.trim().toLowerCase();
  if(seen.has(key))return null;
  seen.add(key);
  clean.push({subjectId:p.subjectId,title:p.title.trim(),date:p.date});
 }
 return {exam,start,end,confirmed,source,revision,papers:clean.sort((a,b)=>a.date.localeCompare(b.date))};
}
export function timing(s:Schedule,today:string,ids:string[]=[]){
 const next=s.papers.find(p=>ids.includes(p.subjectId)&&p.date>=today);
 const date=next?.date??s.start;
 const days=daysTo(date,today);
 const finished=today>(s.end||'2027-12-31');
 const label=finished?'Exam window closed':days<0?s.end?'Exam period underway':'Check the latest timetable':
   days===0?'Today':days===1?'1 day to go':days+' days to go';
 return {days,next,date,finished,label};
}
