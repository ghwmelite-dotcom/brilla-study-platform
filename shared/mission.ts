export type Daily = {day:string;tried:number;correct:number};
export function studyWeek(history:Daily[],today:string){
  const days=Array.from({length:7},(_,i)=>{
    const day=new Date(Date.parse(today)-(6-i)*86400000).toISOString().slice(0,10);
    return history.find(d=>d.day===day)??{day,tried:0,correct:0};
  });
  const active=days.filter(d=>d.tried>0).length;
  const mastered=days.filter(d=>d.tried>=5&&d.correct/d.tried>=0.8).length;
  const tried=days.reduce((n,d)=>n+d.tried,0);
  const correct=days.reduce((n,d)=>n+d.correct,0);
  const previous=history.filter(d=>d.day<today);
  const best=Math.max(0,...previous.map(d=>d.correct));
  return {days,active,mastered,tried,correct,best,record:previous.length>0&&days[6].correct>best};
}

export function milestone(days:number){
  return new Map([[90,'Set a weekly study routine.'],[60,'Start a past paper.'],[30,'Practise against the clock.'],
    [14,'Revisit missed questions.'],[7,'Keep revision short and rest well.']]).get(days);
}
