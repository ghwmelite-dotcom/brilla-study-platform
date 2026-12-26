import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

// Only the one expected test transaction reaches the isolated Worker. No proxy to other routes.
export async function receiver(path, expected, deliver){
  let resolve;
  const received=new Promise(r=>{resolve=r});
  const server=createServer({requestTimeout:15000},async(req,res)=>{
    const end=status=>res.writeHead(status,{'Cache-Control':'no-store'}).end();
    if(req.url!==path)return end(404);
    if(req.method==='GET')return end(204);
    const signature=req.headers['x-paystack-signature'];
    if(req.method!=='POST'||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))return end(401);
    try{
      let size=0;
      const parts=[];
      for await(const part of req){
        size+=part.length;
        if(size>131072)return end(413);
        parts.push(part);
      }
      const raw=Buffer.concat(parts);
      const event=JSON.parse(raw.toString());
      if(!expected()||event?.event!=='charge.success'||event.data?.domain!=='test'||
        event.data.reference!==expected()||event.data.amount!==5000||event.data.currency!=='GHS')return end(409);
      const result=await deliver(raw,signature);
      if(result.status!==200)return end(result.status);
      res.once('finish',()=>resolve({raw,signature}));
      end(200);
    }catch{end(400)}
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port;
  let child;
  return {
    received, url:base+path,
    async publish(exe){
      if(createHash('sha256').update(readFileSync(exe)).digest('hex')!=='6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264')
        throw Error('Unexpected tunnel binary');
      child=spawn(exe,['tunnel','--no-autoupdate','--protocol','http2','--url',base],{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,USERPROFILE:process.env.USERPROFILE}});
      const host=await new Promise((ok,fail)=>{
        let address;
        const timer=setTimeout(()=>fail(Error('Tunnel startup timeout')),45000);
        const parse=chunk=>{
          if(String(chunk).includes(' ERR '))console.error('Tunnel connection error:',String(chunk).match(/timeout|refused|unreachable|TLS|lookup|certificate|dial tcp|canceled/i)?.[0]??'transport');
          const url=String(chunk).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
          if(url)address=url;
          if(address&&String(chunk).includes('Registered tunnel connection')){clearTimeout(timer);ok(address)}
        };
        child.stderr.on('data',parse);
        child.stdout.on('data',parse);
        child.once('error',fail);
        child.once('exit',()=>{clearTimeout(timer);fail(Error('Tunnel closed'))});
      });
      await new Promise(r=>setTimeout(r,5000));
      for(let i=0;i<15;i++){
        const res=await fetch(host+path,{redirect:'error',signal:AbortSignal.timeout(4000)}).catch(e=>{if(i===0)console.log(e.cause?.code??e.name);return null});
        if(i===0&&res)console.log('Tunnel initial probe',res.status);
        if(res?.status===204)return host+path;
        await new Promise(r=>setTimeout(r,1500));
      }
      throw Error('Could not reach the isolated webhook. Do not start checkout.');
    },
    close(){child?.kill();server.close();server.closeAllConnections()}
  };
}
