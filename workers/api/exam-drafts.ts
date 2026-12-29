// Untrusted recovery state only. Never used for scoring, XP or authorization.
const week = 604800000;
const validPath = (s:unknown):s is string => typeof s==='string' && s.length<=768 &&
  /^\/(?:exam\/practice(?:\?[^#]*)?|(?:mock-exams|past-papers)\/[\w%-]+)$/.test(s);
const revision=(s:unknown)=>typeof s==='string' && /^[a-f0-9-]{36}$/.test(s);
export async function examDrafts(req:Request,db:D1Database,student:string){
  const reply=(data:unknown,status=200)=>Response.json({success:status===200,data},{status,headers:{'Cache-Control':'private, no-store'}});
  const now=Date.now(),cutoff=now-week;
  if(req.method==='GET'){
    const {results}=await db.prepare('SELECT path,saved,revision FROM exam_drafts WHERE student=? AND saved>? ORDER BY saved DESC LIMIT 24').bind(student,cutoff).all();
    return reply(results);
  }
  const max=300000;
  if(Number(req.headers.get('content-length'))>max)return reply(null,413);
  const text=await req.text();
  if(text.length>max)return reply(null,413);
  let body;
  try{body=JSON.parse(text);}catch{return reply(null,400);}
  if(validPath(body?.read)){
    const row=await db.prepare('SELECT payload,revision,saved FROM exam_drafts WHERE student=? AND path=? AND saved>?').bind(student,body.read,cutoff).first<{payload:string;revision:string;saved:number}>();
    return row?reply({data:JSON.parse(row.payload),revision:row.revision,saved:row.saved}):reply(null,404);
  }
  if(!validPath(body?.path)||!revision(body.revision)||(body.base!==null&&!revision(body.base)))return reply(null,400);
  const {path,base,data}=body;
  if(data===null){
    const result=await db.prepare('DELETE FROM exam_drafts WHERE student=? AND path=? AND revision=?').bind(student,path,base).run();
    return reply(null,result.meta.changes?200:409);
  }
  if(!data || typeof data!=='object'||Array.isArray(data))return reply(null,400);
  const payload=JSON.stringify(data);
  const [,result]=await db.batch([
    db.prepare('DELETE FROM exam_drafts WHERE rowid IN (SELECT rowid FROM exam_drafts WHERE saved<=? LIMIT 50)').bind(cutoff),
    base===null?
      db.prepare('INSERT OR IGNORE INTO exam_drafts(student,path,revision,payload,saved) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM exam_drafts WHERE student=?)<24')
        .bind(student,path,body.revision,payload,now,student):
      db.prepare('UPDATE exam_drafts SET revision=?,payload=?,saved=? WHERE student=? AND path=? AND revision=?')
        .bind(body.revision,payload,now,student,path,base)
  ]);
  if(!result.meta.changes){
    const replay=await db.prepare('SELECT 1 FROM exam_drafts WHERE student=? AND path=? AND revision=? AND payload=?').bind(student,path,body.revision,payload).first();
    if(!replay)return reply(null,409);
  }
  return reply({revision:body.revision});
}
