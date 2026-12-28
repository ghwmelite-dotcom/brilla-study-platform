import {daily,dayIndex} from './community-daily';

const subjects:Record<string,string[]> = {
  English:['English Language','English'], Science:['Integrated Science','Science'],
  Agriculture:['Agricultural Science','Agriculture','Career Technology'],
  Computing:['Computing','ICT'], Literature:['Literature in English','Literature-in-English','Literature'],
  Accounting:['Financial Accounting','Accounting'], Genetics:['Biology'],
};
export function roomNames(i:number) {
  const {topic}=daily[i];
  if (['Biology','Chemistry','Physics','Geography','Economics','Social Studies'].includes(topic)) return [topic];
  return subjects[topic] ?? ['Core Mathematics','Mathematics','Mathematics (Core)'];
}
export type History = {exercise:number;correct:number};
export function recommend(exam:string, history:History[], now:number) {
  const start=dayIndex(now);
  if(!['BECE','WASSCE'].includes(exam)) return start;
  const missed=history.filter(h=>!h.correct).map(h=>roomNames(h.exercise)[0]);
  const seen=history.slice(0,7).map(h=>h.exercise);
  const pool=daily.map((_,k)=>(start+k)%daily.length)
    .filter(i=>daily[i].exam===exam&&!seen.includes(i));
  // Revisit a missed subject every other day, rotating the rest of the syllabus.
  if(start%2===0) for(const name of missed){
    const match=pool.find(i=>roomNames(i)[0]===name);
    if(match!==undefined) return match;
  }
  return pool[0];
}
export interface MinuteState {
  exam:string; linked:boolean; index:number; done:boolean; correct:boolean;
  xp:number; streak:number; week:number; compete:boolean; remind:boolean;
  leaders:{score:number;players:number}[]; rank:number|null; suggest:boolean;
}
