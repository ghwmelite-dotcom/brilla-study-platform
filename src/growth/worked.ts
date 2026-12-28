// Quick checks take the first item of each topic pair, in bank order.
const notes:Record<string,string[]>={
 'Agricultural Science':['Humus acts like a sponge, holding water that would otherwise drain away.','Cowpea is a legume. Bacteria in its root nodules convert atmospheric nitrogen into usable compounds.','Quarantine gives time to detect infection before animals join the herd.','A cash book tracks money coming in and going out by date.','Drying reduces the moisture available for mould to grow.'],
 BECE:['25% is a quarter. Divide 80 by 4.','Subtract 2 from both sides, then divide 15 by 3.','Triangle angles total 180°. Subtract 40° and 65°.','Add 2, 5 and 8, then divide the sum by 3.','There are five parts. Each is GH₵12; the smaller share takes two.'],
 secondary:['Add exponents with the same base: 2⁷ = 128.','Factor as (x − 2)(x − 3). Compare the two roots.','Use Pythagoras: √(25 + 144) = 13.','HT and TH are two of four equally likely outcomes.','Each term is three times the previous one: 54 × 3.'],
 'A-Level':['Differentiate to get 3x² − 1. At x = 2 this is 12 − 1.','Multiply matching components and add: 6 − 4.','Use the power law: 2 ln 3 = ln 9.','The common ratio is ½. Divide 6 by 1 − ½.','Cosine is 4/5 by Pythagoras. Use 2 sin x cos x.'],
 Physics:['Divide distance by time: 150 ÷ 30.','Multiply mass by acceleration: 3 × 4.','Work is force times distance along the force: 8 × 5.','Wave speed is frequency times wavelength: 5 × 2.','Use I = V/R, so divide 6 by 3.'],
 Biology:['The membrane selectively lets substances pass into and out of the cell.','Digestive enzymes split protein chains into amino acids.','Water travels through xylem; phloem transports sugars.','A primary consumer feeds directly on the producer, here the grass.','Genes are stretches of DNA, packaged into chromosomes.'],
 Chemistry:['Mass number counts protons and neutrons: 11 + 12.','Positive sodium and negative chloride ions attract in a lattice.','Lower pH means greater acidity.','Two water molecules balance four H atoms and two O atoms.','Water passes through the filter while insoluble grains remain.'],
 'English Language':['The subject “each” is singular, even before “of the players”.','The past perfect marks an action completed before another past event.','Scarce means hard to find or in short supply.','The plural girls already ends in s, so the possessive apostrophe follows it.','The wet umbrella suggests it was used in the rain.'],
 'Integrated Science':['The cell membrane selectively controls what enters and leaves.','Water passes through the filter but sand grains remain.','A photovoltaic cell converts light directly to electric current.','Contour rows slow downhill runoff and trap soil.','Evaporation occurs when molecules escape from the liquid surface.']
};
export function worked(exam:string,subject:string,i:number){
 return notes[subject==='Mathematics'?(exam==='BECE'||exam==='A-Level'?exam:'secondary'):subject]?.[i];
}
