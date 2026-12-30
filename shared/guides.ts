import {subjectsFor} from './readiness';

const lessons:Record<string,[string,string,string]>={
 'BECE Mathematics':['How much is left after a 20% discount on GH₵45?','GH₵36','One fifth of 45 is 9. Subtract the discount from the price: 45 − 9 = 36.'],
 'BECE English Language':['“Akosua put the dripping umbrella outside so the floor would stay dry.” Why outside?','To keep water off the floor.','Look for the words after “so”. They explain the reason, not just the action.'],
 'BECE Integrated Science':['Why does a wet shirt dry faster in a breeze?','Moving air speeds up evaporation.','The breeze carries away humid air near the cloth. More water can then escape into the air.'],
 'WASSCE Mathematics':['Find the roots of x² − 7x + 12 = 0.','3 and 4','Find two numbers with sum 7 and product 12. Write (x − 3)(x − 4) = 0, then set each factor equal to zero.'],
 'WASSCE English Language':['Which is correct: “Neither of the teams was ready” or “Neither of the teams were ready”?','Neither of the teams was ready.','In formal exam writing, match the verb to the singular subject “neither”, not the nearby plural noun “teams”.'],
 'WASSCE Integrated Science':['Why does sweating cool the body even in the shade?','Evaporation takes energy from the skin.','The fastest water molecules escape. Heat flows from the skin into the remaining liquid as evaporation continues.'],
 'WASSCE Physics':['A lamp draws 2 A at 12 V for 30 s. How much electrical energy does it use?','720 J','Power = voltage × current = 24 W. Each watt is one joule per second, so multiply 24 by 30.'],
 'WASSCE Biology':['Why does a plant cell become firm in distilled water?','Water enters by osmosis.','The cell sap has a lower water potential. Water enters through the partially permeable membrane and pressure builds against the cell wall.'],
 'WASSCE Chemistry':['Balance Mg + O₂ → MgO.','2Mg + O₂ → 2MgO','Count oxygen first. Two MgO units use both O atoms. Balance the two magnesium atoms with a coefficient of 2, without changing any formula.'],
 'WASSCE Agricultural Science':['A farmer sells 30 crates at GH₵50 each. Variable costs are GH₵900. Find the gross margin.','GH₵600','Sales bring in GH₵1,500. Subtract variable costs only. Fixed costs would also be needed to calculate net profit.']
};

export const guides=['BECE','WASSCE'].flatMap(exam=>subjectsFor(exam).filter(subject=>Object.prototype.hasOwnProperty.call(lessons,exam+' '+subject)).map(subject=>{
 const title=exam+' '+subject;
 const slug=title.toLowerCase().replaceAll(' ','-');
 const [question,answer,reason]=lessons[title];
 return {title,slug,exam,subject,question,answer,reason,path:'/revision/'+slug+'/'};
}));
