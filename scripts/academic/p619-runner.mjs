// Operator-only module. Never expose as a Worker route. Use a dedicated
// production D1 binding; no CLI write fallback and no automatic rollback.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const hashes={
 prepare:'19f4de5cc4763c53a374a20e485323d35b430a453304809b482bcfa475706d15',
 forward:'c5a5aab936b0c2706d62ed6685f2fffd5220e6c2e1cfd6d5b1a5519f1576660e',
 inverse:'9ecf057fde12a880258697bb7d7dd6e372fa4a94844f7e3bd8430e7c5b3d9544'
};
const invoke=(script,...args)=>execFileSync(process.execPath,['scripts/academic/'+script+'.mjs',...args],{stdio:'inherit',timeout:180000});
export function statements(phase){
 const sql=readFileSync('artifacts/academic-local/p619-'+phase+'.sql','utf8');
 assert.equal(createHash('sha256').update(sql).digest('hex'),hashes[phase]);
 const result=[];
 let pending='';
 for(const line of sql.split(/\r?\n/)){
   if(!line.trim()||line.trimStart().startsWith('--'))continue;
   pending+=line+'\n';
   if(!line.trimEnd().endsWith(';'))continue;
   if(/^CREATE TRIGGER/i.test(pending)&&line.trim()!=='END;')continue;
   assert(Buffer.byteLength(pending)<100000);
   result.push(pending);pending='';
 }
 assert(!pending);
 return result;
}
export async function execute(db,phase,approval){
 assert(['prepare','forward','inverse'].includes(phase));
 assert.equal(approval.databaseId,'aa806d65-d3dd-4cf9-9cac-e3ddd252f937');
 assert.equal(approval.phaseHash,hashes[phase]);
 assert.equal(approval.turnstileVerified,true);
 assert.equal(approval.releaseApproved,true);
 assert.equal(approval.source,execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
 assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'');
 const pins=JSON.parse(readFileSync('artifacts/academic-local/p619-pins.json'));
 const age=Date.now()-Date.parse(pins.at);
 assert(age>=0&&age<900000&&pins.turnstile&&pins.recovery.bookmark);
 assert.equal(db.databaseId,approval.databaseId,'Use an independently verified D1 adapter with an explicit database ID');
 return runBatches(db,phase);
}
export async function rehearseRemote(db,phase,marker){
 assert(['prepare','forward','inverse'].includes(phase));
 const target=JSON.parse(readFileSync('artifacts/academic-local/p619qa-target.json'));
 assert(/^brilla-p619qa-isolated-[a-f0-9]{8}$/.test(target.name));
 assert(target.id===db.databaseId && !readFileSync('wrangler.toml','utf8').includes(target.id));
 assert(/^[a-f0-9]{32}$/.test(marker));
 assert.equal(await db.prepare('SELECT marker FROM qa_identity').first('marker'),marker);
 return runBatches(db,phase);
}
async function runBatches(db,phase){
 const commands=statements(phase);
 // Only preparation writes disposable private staging tables. Never split
 // the actual catalogue mutation or inverse across transactions.
 const width=phase==='prepare'?4:commands.length;
 for(let i=0;i<commands.length;i+=width){
   const result=await db.batch(commands.slice(i,i+width).map(s=>db.prepare(s)));
   assert.equal(result.length,Math.min(width,commands.length-i));
   assert(result.every(r=>r.success));
   if(i%40===0)console.log(phase,i+result.length,'/',commands.length);
 }
}
if(process.argv[1]?.endsWith('p619-runner.mjs')){
 assert.equal(process.argv[2],'preflight','Only preflight is exposed at the CLI');
 // Release inputs are the three immutable, privately rehearsed SQL files.
 for(const phase of Object.keys(hashes))console.log('Verified',phase,statements(phase).length);
 invoke('p618-capture','--preflight');
 invoke('p617-live','pins','--preflight');
 console.log('Read-only preflight passed. No production writes.');
}
