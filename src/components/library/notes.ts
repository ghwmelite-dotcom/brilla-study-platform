// Public revision notes written separately from protected library files.
export const notes:Record<string,string>={
 Number:'Write percentages as fractions over 100. For example, 15% of 60 is 15 times 60 divided by 100, or 9. Try 15% of 80. Check: 12.',
 Algebra:'Keep an equation balanced by doing the same thing on both sides. For 2x + 4 = 14, subtract 4 then divide by 2. Check x = 5 by substitution. Try 3x + 2 = 20. Check: 6.',
 Geometry:'Mark known angles and lengths before choosing a rule. In a triangle the angles add to 180 degrees. In a right triangle, legs of 6 and 8 give a hypotenuse of 10: the squares add to 100. Try legs of 9 and 12. Check: 15.',
 Data:'The mean is the total divided by the number of values. For 4, 7 and 10, divide 21 by 3 to get 7. Add 11 and recalculate. Check: 32 divided by 4 is 8.',
 Ratio:'Divide the total by the sum of the ratio parts. Sharing 45 in the ratio 2 to 3 gives 9 per part, so the shares are 18 and 27. Try sharing 60 the same way. Check: 24 and 36.',
 Indices:'When multiplying powers of the same base, add their exponents. Three squared times three cubed is three to the fifth power. For fractional powers the denominator gives the root. Try 64 to the power two thirds. Check: 16.',
 Probability:'For equally likely outcomes, divide favourable outcomes by all possible outcomes. A fair die shows an even number on three of six faces. Try a number above four. Check: two out of six, or one third.',
 Sequences:'Check the differences first, then the ratios. The sequence 5, 9, 13 adds four each time. The sixth term is 5 plus five lots of 4, or 25. Try the next term of 3, 6, 12. Check: 24.',
 Agreement:'Find the subject, ignoring phrases between it and the verb. The box of pencils is full. Box is singular. Try: The keys on the table ___ mine. Check: are.',
 Tenses:'Place both actions on a timeline. Use the past perfect for an earlier completed action: The bell had rung before I arrived. Try: Yesterday I ___ home early. Check: went.',
 Vocabulary:'Use the surrounding sentence to infer meaning. If water is plentiful, there is more than enough. Try replacing plentiful with a word meaning the opposite. Check: scarce.',
 Punctuation:'Use an apostrophe after a regular plural ending in s to show ownership. One teacher owns a teacher’s desk. Several teachers share a teachers’ room. Try a bag belonging to one boy. Check: the boy’s bag.',
 Inference:'An inference combines evidence with what you know. A pupil enters with muddy shoes and a dripping coat. Rain is plausible, but you cannot know how long it rained. Name the clues before choosing a conclusion.',
 Cells:'The cell membrane controls movement into and out of a cell. Mitochondria release energy through aerobic respiration. Which structure helps regulate entry of substances? Check: the cell membrane.',
 Separation:'Use filtration for insoluble particles. Dissolved salts pass through filter paper. To collect water from salty water, evaporate it and cool the vapour to liquid. Check: this is simple distillation.',
 Energy:'Follow the energy change. A falling stone loses gravitational potential energy and gains kinetic energy. A solar cell changes light energy to electrical energy. Try a torch bulb. Check: electrical energy becomes light and heat.',
 Soil:'Large pores between sand grains allow rapid drainage. Plant roots hold soil in place. Contour planting slows water flowing down slopes. Which direction should the rows follow? Check: across the slope along lines of equal height.',
 'Water cycle':'Evaporation changes liquid water into vapour. Condensation changes vapour into liquid. Water droplets form on a cold bottle because nearby water vapour cools. Check: this is condensation.'
};
export function noteFor(topic:string){
 return Object.prototype.hasOwnProperty.call(notes,topic)?notes[topic]:undefined;
}
export function saveNotes(topics:string[]){
 const text=[...new Set(topics)].filter(noteFor).map(t=>t+'\n'+notes[t]).join('\n\n');
 if(!text)return;
 const url=URL.createObjectURL(new Blob(['BrillaPrep — Revision notes\n\n'+text],{type:'text/plain;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;link.download='BrillaPrep-revision.txt';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
