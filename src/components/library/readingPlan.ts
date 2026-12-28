export const readingEnabled=import.meta.env.VITE_P129_READING==='true';
export const brieEnabled=import.meta.env.VITE_P1210_BRIE==='true';
export const liteEnabled=import.meta.env.VITE_P1211_LITE==='true';
export type Gap={topic:string;subject:string;missed:number;topicId?:string;subjectId?:string};
export type Focus=Gap&{exam?:string;card?:string};

const sets:Record<string,Record<string,number>>={
 bece_math:{Number:3,Algebra:7,Geometry:9,Data:14,Ratio:5},
 wassce_core_math:{Indices:3,Algebra:7,Geometry:12,Probability:15,Sequences:4},
 bece_english:{Agreement:1,Tenses:2,Vocabulary:3,Punctuation:12,Inference:4},
 wassce_english:{Agreement:5,Tenses:6,Vocabulary:7,Inference:9},
 bece_science:{Cells:4,Separation:3,Energy:11,Soil:8,'Water cycle':2},
 wassce_int_science:{Cells:3,Separation:11,Energy:9,Soil:7}
};
export function suggest(exam:string,items:{subject:string;topic:string;key:number}[],answers:number[]){
 if(exam!=='BECE'&&exam!=='WASSCE')return [];
 const gaps=new Map<string,Focus>();
 items.forEach(({topic,subject,key},i)=>{
  if(answers[i]===key)return;
  const suffix=subject==='Mathematics'?(exam==='BECE'?'math':'core_math'):
   subject==='English Language'?'english':subject==='Integrated Science'?(exam==='BECE'?'science':'int_science'):null;
  if(!suffix)return;
  const track=exam.toLowerCase()+'_'+suffix;
  const number=sets[track][topic];
  const card=typeof number==='number'?'bp12-'+track+'-'+String(number).padStart(2,'0')+'-1':undefined;
  const id=track+':'+topic;
  gaps.set(id,{exam,subject,topic,card,missed:(gaps.get(id)?.missed??0)+1});
 });
 return [...gaps.values()].sort((a,b)=>b.missed-a.missed);
}
export const original=/^bp12-[a-z_]+-\d{2}-[1-5]$/;
export const validId=(id?:string)=>!!id&&/^[\w-]{1,100}$/.test(id);
