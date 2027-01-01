import type { Promo } from './promoKit'
import type { Story } from './weeklyFilms'

type Paint = CanvasRenderingContext2D
const ink='#052f2a', mint='#abf5d1', paper='#fffcf0', teal='#006554', gold='#ffda41', pale='#deeee5'
const X=338
function box(c:Paint,x:number,y:number,w:number,h:number,fill:string,r=18) {
  c.fillStyle=fill
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fill()
}
function label(c:Paint,s:string,x:number,y:number,px:number,color=ink,width=510){
  c.font='800 '+px+'px "Segoe UI", Arial, sans-serif'
  c.fillStyle=color
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(s,x,y,width)
}
function lines(c:Paint,text:string,y:number,max:number,rows:number,width=490){
  for(let size=max;size>=22;size-=2){
    const rowsOfText=['']
    c.font='800 '+size+'px "Segoe UI", Arial, sans-serif'
    for(const word of text.split(' ')){
      const index=rowsOfText.length-1
      const next=rowsOfText[index]?rowsOfText[index]+' '+word:word
      if(c.measureText(next).width>width && rowsOfText[index]) rowsOfText.push(word)
      else rowsOfText[index]=next
    }
    if(rowsOfText.length<=rows||size===22){
      rowsOfText.forEach((s,i)=>label(c,s,X,y+(i-(rowsOfText.length-1)/2)*size*1.18,size,ink,width))
      return
    }
  }
}
function intro(c:Paint,story:Story,t:number){
  const colors=[gold,'#16947a',mint,'#f2724b','#378377']
  const bg=c.createLinearGradient(0,0,600,945)
  bg.addColorStop(0,teal);bg.addColorStop(1,ink)
  c.fillStyle=bg;c.fillRect(0,0,720,1280)
  for(let i=-1;i<16;i++){
    c.save()
    c.translate(48*i+Math.round(t*4)%48,0)
    c.transform(1,0,-.64,1,0,0)
    c.fillStyle=colors[(i+1)%colors.length]
    c.fillRect(0,0,29,36)
    c.restore()
  }
  c.strokeStyle='#11584c';c.lineWidth=1.5
  for(let k=0;k<10;k++){
    c.beginPath();c.arc(632,1450,370+22*k,.98*Math.PI,1.86*Math.PI);c.stroke()
  }
  box(c,60,119,51,51,gold,26)
  label(c,'B',85,146,31)
  label(c,'Brilla Prep',211,146,33,paper,178)
  label(c,story.track==='tour'?'GUIDED TOUR':story.track==='season'?'STUDY HABIT':story.track==='quote'?'COMMUNITY':story.track.toUpperCase(),525,147,26,mint,190)
}
function quiz(c:Paint,story:Story,t:number,reveal:number){
  const solved=t>=reveal
  const limit=story.track==='nsmq'?3:5
  const left=Math.max(0,reveal-t)
  label(c,story.headline,X,332,50,teal)
  const equations=story.lines[0].split(/ {4,}/)
  if(equations.length===3) equations.forEach((str,i)=>label(c,str,X,414+i*65,46))
  else lines(c,story.lines[0].replace(/(\d) (V|A|kg|m|seconds|metres|joules)\b/g,'$1\u00a0$2'),480,56,3)
  story.choices?.forEach((value,i)=>{
    const x=83+174*i,correct=solved&&i===story.correct
    box(c,x,612,161,106,correct?gold:pale)
    label(c,'ABC'[i],x+80,638,21,teal)
    label(c,value,x+80,680,41,ink,145)
  })
  if(!solved){
    label(c,left>limit?'Choose A, B or C':Math.ceil(left)+(left<=1?' second':' seconds'),X,805,41,ink)
    box(c,100,878,476,14,'#cee1d9',7)
    box(c,100,878,Math.max(14,476*Math.min(1,left/limit)),14,teal,7)
  }else{
    label(c,story.lines[1],X,788,29,teal)
    const scale=Math.min(1,(t-reveal)*3)
    box(c,X-246*scale,840,492*scale,81,ink,14)
    if(scale===1)label(c,story.solution||'',X,880,40,gold,458)
  }
}
function tour(c:Paint,story:Story,t:number,end:number) {
  const index=Math.min(2,Math.floor(t*3/end))
  const phase=t*3/end-index
  lines(c,story.headline,347,46,2)
  box(c,109,439,458,326,pale,25)
  box(c,123,454,430,296,'white',16)
  box(c,123,454,430,66,ink,14)
  label(c,'BRILLA PREP    /    DEMO',X,488,22,mint)
  const panels:Record<string,string[][]>={
    'Find a starting point':[['BECE','WASSCE','NSMQ'],['Maths','English','Science'],['10 free questions','Start free check']],
    'Plan your week':[['Maths','English','Science'],['15 min','30 min','45 min'],['Mon · Maths','Wed · English','Fri · Science']],
    'Unstick a difficult topic':[['BECE','WASSCE','NSMQ'],['Number','Algebra','Geometry'],['25% of 80','80 ÷ 4 = 20']],
    'Plan around the exam':[['Exam timetable','View dates'],['BECE','WASSCE'],['Check the source','Read the notice']],
    'Know what to revisit':[['Question 10','Show results'],['Example score','7 out of 10'],['Revise first','Percentages']],
    'Make time for revision':[['Maths','English','Science'],['15 min','30 min','45 min'],['Revision session','Add to calendar']],
    'Pause before the answer':[['Video revision','Pick a lesson'],['3x = 18','What is x?'],['Divide by 3','x = 6']],
    'Try a new subject':[['Free practice','Readiness check'],['Physics','Chemistry','Biology'],['Example score','8 out of 10']],
  }
  const rows=panels[story.headline]?.[index] ?? [story.lines[index]]
  const active=rows.length===2?1:Math.min(rows.length-1,Math.floor(phase*4))
  rows.forEach((value,i)=>{
    const h=200/rows.length
    const y=533+i*h
    box(c,140,y,396,h-11,i===active?gold:pale,12)
    label(c,value,X,y+(h-11)/2,26,ink,360)
  })
  label(c,story.lines[index],X,835,35,ink,508)
  for(let i=0;i<3;i++){
    box(c,176+i*112,897,100,10,pale,5)
    if(i<=index)box(c,176+i*112,897,i<index?100:Math.max(8,phase*100),10,teal,5)
  }
}
function demo(c:Paint,story:Story,t:number,end:number) {
  const index=Math.min(2,Math.floor(t*3/end))
  lines(c,story.headline,381,53,2)
  label(c,'THIS WEEK’S PLAN',X,508,23,teal)
  story.lines.forEach((text,i)=>{
    const y=561+i*118
    const current=i===index
    box(c,80,y,516,98,current?gold:pale)
    box(c,99,y+23,52,52,i<=index?ink:paper,26)
    label(c,String(i+1),125,y+50,25,i<=index?paper:ink)
    label(c,text,369,y+49,30,ink,405)
    if(current){
      box(c,88,y+90,Math.max(7,500*(t*3/end-index)),6,teal,3)
    }
  })
}
function endCard(c:Paint,t:number){
  label(c,'FREE READINESS CHECK',X,272,30,mint)
  label(c,'10 questions.',X,392,74,paper,559)
  label(c,'Your next step.',X,483,69,gold,558)
  for(let i=0;i<10;i++)box(c,84+52*i,586,42,14,i<t*5?mint:'#286b5e',7)
  label(c,'Try them on Brilla Prep',X,697,42,paper)
  box(c,63,762,550,238,paper,26)
}

export function weeklyFrame(c:Paint,promo:Promo,time:number) {
  const story=promo.story
  if(!story)return
  intro(c,story,time)
  if(time>=promo.end)endCard(c,time-promo.end)
  else{
    box(c,54,216,568,744,paper,29)
    box(c,84,191,508,64,gold,32)
    label(c,story.badge,X,224,27,ink,470)
    if(story.track==='quote'){
      label(c,'“',X,365,118,teal)
      lines(c,story.headline,575,46,6)
      label(c,story.byline||'',X,850,31,teal)
    }else if(story.choices)quiz(c,story,time,promo.reveal)
    else if(story.track==='tour')tour(c,story,time,promo.end)
    else demo(c,story,time,promo.end)
    label(c,'brillaprep.org   /   Code  '+promo.code,X,1025,29,gold,552)
  }
  label(c,promo.paid?'Ad  •  Paid partnership + commission':'Ad  •  I may earn a commission',X,1091,23,mint,550)
}