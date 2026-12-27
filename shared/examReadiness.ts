export type TopicEvidence={
 subjectId:string; subject:string; topicId:string; topic:string; available:number;
 attempted:number; correct:number; today:number; goal:number;
};
export function measure(rows:TopicEvidence[]){
 const attempted=rows.reduce((n,r)=>n+r.attempted,0);
 const correct=rows.reduce((n,r)=>n+r.correct,0);
 const today=rows.reduce((n,r)=>n+r.today,0);
 const covered=rows.filter(r=>r.attempted>0).length;
 const weak=rows.filter(r=>r.attempted&&r.correct/r.attempted<0.7);
 const accuracy=attempted?Math.round(100*correct/attempted):null;
 const score=attempted>=10&&covered>=3?Math.round(100*correct/attempted*covered/rows.length):null;
 return {score,accuracy,today,covered,attempted,weak};
}
