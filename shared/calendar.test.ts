import {it,expect} from 'vitest';
import {baseline,timing,validateSchedule} from './calendar';
import {measure} from './examReadiness';
import {programme} from './revisionProgramme';

const [bece,wassce]=baseline;
const paper={subjectId:'s',date:'2027-05-08',title:'Written'};
const row={subjectId:'s',subject:'Science',topicId:'a',topic:'Energy',attempted:4,available:10,today:0,correct:3,goal:1};
it('uses Ghana calendar days, not end of month',()=>{
 expect(timing(wassce,'2026-12-27').days).toBe(100);
 expect(programme(wassce,'2027-04-07',[row])).toBeNull();
 expect(timing(bece,'2026-12-27').days).toBe(129);
 expect(timing(bece,bece.start).label).toBe('Today');
 expect(timing(bece,bece.end).finished).toBe(false);
 expect(programme(bece,'2027-05-13',[row])).toBeNull();
});
it('changes the countdown only for the matching paper',()=>{
 const s={...bece,papers:[paper]};
 expect(timing(s,'2027-05-01',['s']).days).toBe(7);
 expect(timing(s,'2027-05-01',['other']).days).toBe(4);
 expect(timing(s,'2027-05-09',['s']).next).toBeUndefined();
});
it.each([{start:'2027-02-30'},{source:'https://waecgh.org.invalid/'},{source:'http://waecgh.org'},
 {end:'2027-04-04'},{papers:[paper,paper]},{papers:[{...paper,date:'2027-05-20'}]},
 {papers:[{...paper,subjectId:'other'}]},{confirmed:false,papers:[paper]}])('rejects invalid publication %j',change=>{
 expect(validateSchedule({...bece,...change},new Set(['s']))).toBeNull();
});
it.each([[100,90],[90,90],[89,61],[61,61],[60,31],[31,31],[30,15],[15,15],[14,8],[8,8],[7,1],[1,1],[0,0],[-2,0]])('adapts at %i days',(days,min)=>{
 const today=new Date(Date.parse(bece.start)-days*86400000).toISOString().slice(0,10);
 expect(programme(bece,today,[row])?.phase.min).toBe(min);
});
it('uses evidence, skips thin scores, and favours missed topics',()=>{
 expect(measure([row]).score).toBeNull();
 const weak={...row,topicId:'b',correct:0};
 expect(measure([row,row,row,{...row,attempted:0,correct:0}]).score).toBe(56);
 expect(programme(bece,'2027-02-20',[row,weak])?.topic).toBe(weak);
 expect(programme(bece,'2027-05-02',[{...row,today:5}])?.remaining).toBe(0);
});
