import {studyWeek,type Daily} from './mission';

export function progress(history:Daily[],today:string){
 const current=studyWeek(history,today);
 const previous=studyWeek(history,new Date(Date.parse(today)-7*86400000).toISOString().slice(0,10));
 const accuracy=(week:typeof current)=>week.tried?Math.round(100*week.correct/week.tried):null;
 return {through:today,active:current.active,tried:current.tried,correct:current.correct,
   accuracy:accuracy(current),previous:accuracy(previous),previousCount:previous.tried};
}
export type Summary=ReturnType<typeof progress>&{exam:string;subject:string};
