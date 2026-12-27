import {daysTo,timing,type Schedule} from './calendar';
import type {TopicEvidence} from './examReadiness';

export const phases=[
 {min:90,name:'Build foundations',count:10,task:'Try a new topic and review each explanation.'},
 {min:61,name:'Close gaps',count:15,task:'Correct your weakest topic before moving on.'},
 {min:31,name:'Past paper practice',count:20,task:'Practise exam questions, then try a past paper.'},
 {min:15,name:'Timed mocks',count:20,task:'Sit a timed mock and note what slowed you down.'},
 {min:8,name:'Targeted revision',count:10,task:'Revisit tricky topics in short sets.'},
 {min:1,name:'Final review',count:5,task:'Review key ideas and leave time for rest.'},
 {min:0,name:'Exam period',count:3,task:'Check your paper and venue. Keep any practice short.'}
];
export function programme(s:Schedule,today:string,rows:TopicEvidence[]){
 const time=timing(s,today,rows.map(r=>r.subjectId));
 if(time.finished||(!s.end&&today>s.start)||!rows.length)return null;
 const phase=phases.find(p=>Math.max(0,daysTo(s.start,today))>=p.min)!;
 const relevant=time.next?rows.filter(r=>r.subjectId===time.next?.subjectId):rows;
 const completed=relevant.reduce((sum,r)=>sum+r.today,0);
 const goal=Math.min(phase.count,relevant.reduce((sum,r)=>sum+r.available,0));
 const remaining=Math.max(0,goal-completed);
 const priority=(r:TopicEvidence)=>r.attempted?r.correct/r.attempted:phase.min===90?-1:0.69;
 const pending=relevant.filter(r=>r.today<r.available);
 const topic=pending.sort((a,b)=>a.today-b.today||priority(a)-priority(b)||a.attempted-b.attempted)[0]??relevant[0];
 const count=Math.min(remaining,topic.available-topic.today,5);
 const query=new URLSearchParams({mode:'drill',subject:topic.subjectId,topic:topic.topicId,planExam:s.exam,count:String(count)});
 const href=phase.min===15?'/mock-exams':phase.min===31?'/past-papers':'/exam/practice?'+query;
 const timeline=phases.map((p,i)=>({...p,until:new Date(Date.parse(s.start)-p.min*86400000).toISOString().slice(0,10),
  from:i===0?today:new Date(Date.parse(s.start)-(phases[i-1].min-1)*86400000).toISOString().slice(0,10)}))
  .filter(p=>p.min<=phase.min);
 return {phase,topic,goal,remaining,count,href,timeline,drill:'/exam/practice?'+query};
}
