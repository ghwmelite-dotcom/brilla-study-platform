export const exams=['BECE','WASSCE','NSMQ','IGCSE','A-Level'] as const;
import {seniorSocial,extraItems} from './readiness-extra';
const sciences=['Mathematics','Physics','Biology','Chemistry'];
export function subjectsFor(exam:string){
  if(exam==='BECE')return ['Mathematics','Integrated Science','English Language','Computing','Social Studies'];
  if(exam==='WASSCE')return [...sciences,'Integrated Science','English Language','Agricultural Science','Social Studies'];
  if(exam==='IGCSE')return [...sciences,'English Language'];
  return sciences;
}
export interface Attempt { exam:string; subject:string; answers:number[]; dayKey?:string }
export type Item=[string,string,string,string,string,string];
// Public practice samples. Each tuple contains topic, prompt, key and three distractors.
const basic:Item[]=[
 ['Number','What is 25% of 80?','20','25','10','40'],
 ['Number','Calculate 3/4 + 1/8.','7/8','4/12','5/8','1'],
 ['Algebra','Solve 3x + 2 = 17.','5','6','7','15'],
 ['Algebra','Simplify 4a + 2b − a.','3a + 2b','5a + 2b','5ab','3a + b'],
 ['Geometry','Two angles in a triangle are 40° and 65°. Find the third.','75°','85°','105°','115°'],
 ['Geometry','Area of a rectangle measuring 6 cm by 4 cm?','24 cm²','20 cm²','10 cm²','12 cm²'],
 ['Data','Mean of 2, 5 and 8?','5','3','15','6'],
 ['Data','A bag holds 3 green and 2 red beads. Probability of drawing green at random?','3/5','2/5','1/3','3/2'],
 ['Ratio','Divide GH₵60 in the ratio 2:3. What is the smaller share?','GH₵24','GH₵20','GH₵30','GH₵36'],
 ['Ratio','Four pens cost GH₵12. At the same rate, what do six cost?','GH₵18','GH₵24','GH₵16','GH₵8']
];
const secondary:Item[]=[
 ['Indices','Simplify 2³ × 2⁴.','128','64','24','32'],
 ['Indices','Evaluate 27 to the power 2/3.','9','3','18','81'],
 ['Algebra','Find the larger root of x² − 5x + 6 = 0.','3','2','−2','−3'],
 ['Algebra','If x+y=9 and x−y=3, find x.','6','3','9','12'],
 ['Geometry','Find the hypotenuse for perpendicular sides 5 and 12.','13','17','7','15'],
 ['Geometry','What is sin 30°?','1/2','1','√3/2','0'],
 ['Probability','Probability of exactly one head in two independent fair coin tosses?','1/2','1/4','3/4','1'],
 ['Probability','Probability of a prime number on a fair six-sided die numbered 1–6?','1/2','1/3','2/3','1/6'],
 ['Sequences','Next term: 2, 6, 18, 54, … (geometric)','162','108','72','216'],
 ['Sequences','Find the 10th term of the arithmetic sequence 3, 7, 11, …','39','43','40','36']
];
const advanced:Item[]=[
 ['Calculus','Gradient of y = x³ − x at x = 2?','11','12','6','5'],
 ['Calculus','Integral of 3x² from 0 to 2?','8','6','12','4'],
 ['Vectors','Dot product of (2, −1) and (3, 4)?','2','10','−2','6'],
 ['Vectors','Magnitude of (−3, 4, 12)?','13','19','169','15'],
 ['Logarithms','If ln x = 2 ln 3, find x.','9','6','3','2'],
 ['Logarithms','Solve log₂(x − 1) = 4.','17','15','9','8'],
 ['Series','Sum to infinity: 6 + 3 + 1.5 + … (geometric)','12','9','18','10'],
 ['Series','Coefficient of x² in (1 + 2x)⁴?','24','12','16','8'],
 ['Trigonometry','If sin x = 3/5 and x is acute, find sin 2x.','24/25','6/5','9/25','7/25'],
 ['Trigonometry','How many solutions does cos 2x = 0 have in [0, 2π)?','4','2','1','8']
];
const physics:Item[]=[
 ['Motion','A runner covers 150 m in 30 s. Average speed?','5 m/s','15 m/s','30 m/s','45 m/s'],
 ['Motion','Speed increases uniformly from 2 to 14 m/s in 4 s along a straight line. Acceleration?','3 m/s²','4 m/s²','12 m/s²','2 m/s²'],
 ['Forces','Net force on 4 kg accelerating at 3 m/s²?','12 N','7 N','1 N','24 N'],
 ['Forces','Weight of a 6 kg mass where g = 10 N/kg?','60 N','6 N','16 N','600 N'],
 ['Energy','Work done by a constant 8 N force over 5 m in its direction?','40 J','13 J','3 J','1.6 J'],
 ['Energy','Power when 120 J is transferred in 4 s?','30 W','480 W','60 W','116 W'],
 ['Waves','A wave has frequency 5 Hz and wavelength 3 m. Speed?','15 m/s','8 m/s','2 m/s','3 m/s'],
 ['Waves','Which wave can travel through a vacuum?','Light','Sound','Water ripple','Seismic P wave'],
 ['Electricity','Current through 4 Ω with 12 V across it?','3 A','48 A','8 A','16 A'],
 ['Electricity','Two 6 Ω resistors in parallel have what equivalent resistance?','3 Ω','12 Ω','6 Ω','36 Ω']
];
export function questions(exam:string,subject:string){
  const items=exam==='WASSCE'&&subject==='Social Studies'?seniorSocial:Object.prototype.hasOwnProperty.call(extraItems,subject)?extraItems[subject]:subject==='Physics'?physics:exam==='BECE'?basic:exam==='A-Level'?advanced:secondary;
  return items.map(([topic,prompt,...options],i)=>{
    const key=([2,0,3,1,3,2,1,0,2,1][i]+Math.max(0,Object.keys(extraItems).indexOf(subject)+1))%4;
    [options[0],options[key]]=[options[key],options[0]];
    return {topic,prompt,options,key};
  });
}
export function sample(exam:string,subject:string,size:number){
  return questions(exam,subject).filter((_,i)=>size!==5||i%2===0);
}
// One of each topic pair, cycling all 32 masks. Preserve the set on saved plans.
export function challengeDay(day:unknown):day is string {
  return typeof day==='string' && /^20\d\d-\d\d-\d\d$/.test(day)
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
}
export function dailySet(exam:string,subject:string,day:string){
  const mask=(Math.floor(Date.parse(day)/86400000)*13)%32;
  return questions(exam,subject).filter((_,i)=>i%2===((mask>>(i>>1))&1));
}
export function grade(input:Attempt){
  if(!input || !exams.some(e=>e===input.exam)||!subjectsFor(input.exam).includes(input.subject)
    || !Array.isArray(input.answers)||![5,10].includes(input.answers.length)
    || Array.from(input.answers).some(a=>!Number.isInteger(a)||a<0||a>3)) return null;
  const scores=new Map<string,number>();
  if(input.dayKey!==undefined && (!challengeDay(input.dayKey)||input.answers.length!==5||!['BECE','WASSCE','NSMQ'].includes(input.exam)))return null;
  const items=input.dayKey?dailySet(input.exam,input.subject,input.dayKey):sample(input.exam,input.subject,input.answers.length);
  items.forEach(({topic,key},i)=>scores.set(topic,(scores.get(topic)??0)+Number(input.answers[i]===key)));
  const topics=Array.from(scores,([name,score])=>({name,score})).sort((a,b)=>a.score-b.score);
  return {topics,total:topics.reduce((n,t)=>n+t.score,0)};
}
