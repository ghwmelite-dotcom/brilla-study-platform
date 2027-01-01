// Partner Hub port of Video Studio's creator-video exporter. Keep the original AAC.
import { CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output } from 'mediabunny'
import {weeklyFrame} from './weeklyScene'
import qr from 'qrcode-generator'
import type { Promo } from './promoKit'

const ink = '#052f2a'
const mint = '#abf5d1'
const gold = '#ffda41'

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number, color: string) {
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold ' + size + 'px Arial, sans-serif'
  ctx.fillText(text, x, y, max)
}

function overlays(promo: Promo) {
  const paint = (final: boolean) => {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 1280
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Canvas unavailable')
    ctx.fillStyle = ink
    ctx.fillRect(42, 1060, 592, 67)
    label(ctx, promo.paid ? 'Ad  •  Paid partnership + commission' : 'Ad  •  I may earn a commission', 338, 1091, 23, 551, mint)
    if (!final) {
      ctx.fillStyle = ink
      ctx.fillRect(42, 984, 592, 77)
      label(ctx, 'brillaprep.org   /   Code  ' + promo.code, 338, 1025, 29, 552, gold)
    } else {
      ctx.fillStyle = '#fffcf0'
      ctx.fillRect(80, 772, 515, 220)
      label(ctx, 'brillaprep.org', 440, 820, 38, 292, ink)
      label(ctx, 'SIGN UP WITH CODE', 440, 878, 20, 291, '#006956')
      label(ctx, promo.code, 440, 934, 43, 290, ink)
      const matrix = qr(0, 'M')
      matrix.addData(promo.link)
      matrix.make()
      const count = matrix.getModuleCount()
      const cell = Math.floor(208 / (count + 8))
      const offset = Math.floor(count * cell / 2)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(72, 777, 208, 208)
      ctx.fillStyle = ink
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          if (matrix.isDark(y, x)) ctx.fillRect(176 - offset + x * cell, 881 - offset + y * cell, cell, cell)
        }
      }
    }
    return canvas
  }
  return [paint(false), paint(true)]
}

async function renderWeek(input:Input, target:BufferTarget, canvas:HTMLCanvasElement, ctx:CanvasRenderingContext2D,
  layers:HTMLCanvasElement[], promo:Promo, signal:AbortSignal, progress:(n:number)=>void) {
  const track=await input.getPrimaryAudioTrack()
  const decoderConfig=await track?.getDecoderConfig()
  if(!track || !decoderConfig || track.codec!=='aac')throw Error('Studio audio unavailable')
  const output=new Output({target,format:new Mp4OutputFormat({fastStart:'in-memory'})})
  const audio=new EncodedAudioPacketSource('aac')
  const video=new CanvasSource(canvas,{codec:'avc',bitrate:1450000})
  const fps=20
  output.addAudioTrack(audio)
  output.addVideoTrack(video,{frameRate:fps})
  await output.start()
  try{
    let frame=0,first=true
    const count=promo.duration*fps
    async function drawUntil(time:number) {
      while(frame<count && frame/fps<time){
        signal.throwIfAborted()
        const t=frame/fps
        weeklyFrame(ctx,promo,t)
        ctx.drawImage(layers[Number(t>=promo.end)],0,0)
        await video.add(t,1/fps)
        frame++
        if(frame%5===0)progress(Math.floor(100*frame/count))
      }
    }
    for await(const packet of new EncodedPacketSink(track).packets()){
      signal.throwIfAborted()
      await drawUntil(packet.timestamp)
      await audio.add(packet,first?{decoderConfig}:undefined)
      first=false
    }
    audio.close()
    await drawUntil(promo.duration)
    video.close()
    await output.finalize()
  }catch(e){
    await output.cancel().catch(()=>undefined)
    throw e
  }
}

export async function exportPromo(blob: Blob, promo: Promo, signal: AbortSignal, progress: (value: number) => void) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] })
  try {
    const target = new BufferTarget()
    const layers = overlays(promo)
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 1280
    const ctx = canvas.getContext('2d', {alpha:false})
    if (!ctx) throw Error('No video canvas')
    if(promo.story) {
      await renderWeek(input,target,canvas,ctx,layers,promo,signal,progress)
    } else {
      const conversion = await Conversion.init({
        input, output: new Output({ target, format: new Mp4OutputFormat({ fastStart: 'in-memory' }) }),
        video: { codec: 'avc', bitrate: 1600000, process(frame) {
          frame.draw(ctx, 0, 0, 720, 1280)
          ctx.drawImage(layers[Number(frame.timestamp >= promo.end - 0.012)], 0, 0)
          return canvas
        } },
        audio: { codec: 'aac' },
      })
      if (!conversion.isValid || conversion.discardedTracks.length > 0) throw Error('Unsupported video tracks')
      const cancel = () => { void conversion.cancel().catch(() => undefined) }
      signal.throwIfAborted()
      signal.addEventListener('abort', cancel, {once:true})
      conversion.onProgress = fraction => progress(Math.floor(fraction * 100))
      try { await conversion.execute() } finally { signal.removeEventListener('abort', cancel) }
      signal.throwIfAborted()
    }
    if (!target.buffer) throw Error('Incomplete export')
    const file = new File([target.buffer], "Brilla-" + (promo.story ? promo.story.week+'-' : '') + promo.exam + '-' + promo.code + '.mp4', { type: 'video/mp4' })
    const output = new Input({source:new BlobSource(file), formats:[MP4]})
    try {
      if (!(await output.getPrimaryAudioTrack()) || !(await output.getPrimaryVideoTrack()) ||
        Math.abs(await output.computeDuration() - promo.duration) > 0.25) throw Error('Incomplete video')
    } finally { output.dispose() }
    return file
  } finally { input.dispose() }
}