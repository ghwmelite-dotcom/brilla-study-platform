import qrCode from 'qrcode-generator'

export function scoreImage(canvas:HTMLCanvasElement, data:{
  day:string;exam:string;subject:string;total:number;nickname:string;url:string;campaign:boolean
}){
  const {exam,subject,day,nickname,url,total,campaign}=data
  canvas.width=1080
  canvas.height=1920
  const c=canvas.getContext('2d')
  if(!c)throw Error('Canvas unsupported')
  const ink='#062E28',gold='#FFDB46',mint='#B9FADE',paper='#FFFDF4',green='#006548'
  const box=(x:number,y:number,w:number,h:number,r:number,color:string)=>{
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  const text=(copy:string,y:number,size:number,color=ink,weight=800,x=540,max=850)=>{
    c.fillStyle=color
    c.textAlign='center'
    c.textBaseline='middle'
    c.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif'
    c.fillText(copy,x,y,max)
  }
  const gradient=c.createLinearGradient(0,0,1080,1700)
  gradient.addColorStop(0,green)
  gradient.addColorStop(1,ink)
  c.fillStyle=gradient
  c.fillRect(0,0,1080,1920)
  for(const y of [54,1818])for(let i=0;i<18;i++){
    c.save()
    c.translate(30+i*60,y+22)
    c.rotate(Math.PI/4)
    box(-16,-16,32,32,3,[gold,mint,'#2A977F'][i%3])
    c.restore()
  }
  box(292,151,78,78,39,gold)
  text('B',193,52,ink,900,331)
  text('Brilla Prep',194,65,paper,800,570)
  text(campaign?'S C H O O L   W A R S':'D A I L Y   Q U I Z',301,40,gold)
  box(72,385,936,755,56,paper)
  text(exam+'   /   '+subject,488,53,green)
  text(nickname||'My challenge score',606,68)
  text(total+' / 5',814,240)
  for(let i=0;i<5;i++)box(183+i*146,961,130,26,13,i<total?green:'#D4DFD8')
  text(day,1060,43,green,600)
  text(total===5?'Can you match me?':'Can you beat me?',1242,75,gold)
  text('Scan to try the same five questions',1335,46,paper,600)
  const qr=qrCode(0,'M')
  qr.addData(url)
  qr.make()
  const n=qr.getModuleCount()
  const cell=Math.floor(330/(n+8))
  box(375,1392,330,330,18,'#FFFFFF')
  c.fillStyle=ink
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    if(qr.isDark(i,j))c.fillRect(Math.floor(540+(j-n/2)*cell),Math.floor(1557+(i-n/2)*cell),cell,cell)
  }
  text('brillaprep.org',1770,43,mint)
}
