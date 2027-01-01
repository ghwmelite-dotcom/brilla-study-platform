import qr from 'qrcode-generator'
import {useRef,useEffect,useState} from 'react'
import type {AffiliateProfile} from '@/types'
const sets=[
 ['BECE','Maths','GH₵100 rises by 20%,','then falls by 20%.','Back to GH₵100?','GH₵96','GH₵120 × 0.80 = GH₵96'],
 ['WASSCE','Core Maths','(x − 3)(x + 2) = 0','One root is 3.','What’s the other?','−2','x + 2 = 0 gives x = −2'],
 ['NSMQ','Physics','A cyclist rides 60 m','in 5 seconds.','Average speed?','12 m/s','60 m ÷ 5 s = 12 m/s']
]
export function PartnerStudio({profile,paid}:{profile:AffiliateProfile;paid:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [index,select]=useState(0)
 const [busy,setBusy]=useState(false)
 const [error,show]=useState('')
 const [exam,subject,line1,line2,line3,answer,why]=sets[index]
 const disclosure=paid?'Ad • Paid partnership with Brilla Prep. I may earn commission.':'Affiliate link • I may earn a commission if you subscribe.'
 const caption=[disclosure,exam+' '+subject+' challenge',line1+' '+line2+' '+line3,'Try it before checking the answer. Practise on Brilla Prep with my code '+profile.referralCode+' • '+profile.referralLink].join('\n')
 useEffect(()=>{
  const el=canvas.current
  const ctx=el?.getContext('2d')
  if(!el||!ctx)return
  const ink='#052f2b',gold='#ffda42',paper='#fffdf3',mint='#a5edce'
  const code=qr(0,'M')
  code.addData(profile.referralLink);code.make()
  const count=code.getModuleCount(),cell=Math.floor(242/(count+8))
  function draw(c:CanvasRenderingContext2D){
   const label=(str:string,y:number,size:number,color=paper)=>{
    c.fillStyle=color;c.textAlign='center';c.font='bold '+size+'px Arial';c.fillText(str,360,y,630)
   }
   c.fillStyle=ink;c.fillRect(0,0,720,1280)
   for(let i=0;i<24;i++){
    c.save();c.translate(i*32,20);c.rotate(Math.PI/4);c.fillStyle=[gold,mint,'#158065'][i%3];c.fillRect(-10,-10,20,20);c.restore()
   }
   label('Brilla Prep',110,54);label(exam+'    /    '+subject,172,32,mint)
   c.fillStyle=paper;c.beginPath();c.roundRect(32,214,656,440,30);c.fill()
   label(line1,315,56,ink);label(line2,390,56,ink);label(line3,465,56,ink)
   label('Can you solve it?',580,56,'#006647')
   label('Practise at brillaprep.org',737,45,gold)
   c.fillStyle='white';c.fillRect(236,775,248,248);c.fillStyle=ink
   for(let y=0;y<count;y++)for(let x=0;x<count;x++)if(code.isDark(y,x))c.fillRect(Math.round(360-count*cell/2)+x*cell,Math.round(899-count*cell/2)+y*cell,cell,cell)
   label('Use code  '+profile.referralCode,1090,44)
   label(disclosure,1175,25,mint)
  }
  draw(ctx)
 },[profile,disclosure,exam,subject,line1,line2,line3])
 return <div className="phStudio">
 <canvas width="720" height="1280" ref={canvas} aria-label={caption}/>
 <div><h3>Make a quiz for your audience</h3><p>Choose a subject. Your link and code are built into the artwork. Keep the disclosure with every share.</p>
 <select aria-label="Quiz" value={index} disabled={busy} onChange={e=>select(Number(e.target.value))}>{sets.map(([name,topic],n)=><option key={name} value={n}>{name} • {topic}</option>)}</select>
 <p>Answer · {why}</p>
 <textarea aria-label="Caption with disclosure" readOnly rows={6} value={caption} onFocus={e=>e.target.select()}/>
 <div className="phActions">
 <button onClick={async()=>{try{await navigator.clipboard.writeText(caption);show('Caption copied.')}catch{show('Select and copy the caption above.')}}}>Copy caption</button>
 <button className="phLight" onClick={()=>{const a=document.createElement('a');a.href=canvas.current!.toDataURL();a.download='Brilla-'+exam+'.png';a.click()}}>Save poster</button>
 <button disabled={busy} className="phLight" onClick={async()=>{
  try{setBusy(true);show('Keep this tab open while the clip records.')
    await recordClip(canvas.current!,exam,answer,why)
    show('Clip ready. Review it before sharing.')
  }catch{show('Video recording is unavailable here. Save the poster or try Chrome.')}finally{setBusy(false)}
 }}>{busy?'Recording…':'Save 10s clip'}</button>
 <a className="phLink" href={'https://wa.me/?text='+encodeURIComponent(caption)} target="_blank" rel="noreferrer">Share via WhatsApp</a>
 </div><p role="status">{error}</p></div></div>
}

async function recordClip(source:HTMLCanvasElement,exam:string,answer:string,why:string){
 const mime=['video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 if(!mime)throw Error()
 const out=document.createElement('canvas')
 out.width=720;out.height=1280
 const c=out.getContext('2d')!
 const stream=out.captureStream(15)
 try{
  const writer=new MediaRecorder(stream,{mimeType:mime})
  const chunks:Blob[]=[]
  await new Promise<void>((resolve,reject)=>{
   const start=performance.now()
   const frame=()=>{
    const elapsed=(performance.now()-start)/1000
    c.drawImage(source,0,0)
    c.fillStyle='#fffdf3';c.fillRect(55,481,610,161)
    c.textAlign='center';c.fillStyle='#006647';c.font='bold 62px Arial'
    c.fillText(elapsed<5?String(5-Math.floor(elapsed)):answer,360,559,595)
    if(elapsed>=5){c.font='bold 36px Arial';c.fillText(why,360,613,590)}
    c.fillStyle='#ffda42';c.fillRect(32,663,656*Math.min(1,elapsed/10),8)
   }
   writer.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   writer.start()
   frame()
   const timer=setInterval(frame,80)
   const end=setTimeout(()=>{if(writer.state==='recording')writer.stop()},10000)
   const clear=()=>{clearInterval(timer);clearTimeout(end)}
   writer.onerror=()=>{clear();reject(Error())}
   writer.onstop=()=>{clear();resolve()}
  })
  if(!chunks.length)throw Error()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(chunks,{type:mime}));a.download='Brilla-'+exam+'.'+mime.split('/')[1];a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }finally{stream.getTracks().forEach(t=>t.stop())}
}
