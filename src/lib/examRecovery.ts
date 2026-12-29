const prefix = 'brilla:exam:v1:';
const lifetime = 7 * 86400000;
export const validPath = /^\/(?:exam\/practice(?:\?[^#]*)?|(?:mock-exams|past-papers)\/[\w%-]+)$/;
export const owner = (id:string) => prefix + encodeURIComponent(id) + ':';

export function read(key:string) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const record = JSON.parse(raw);
    if (Number.isFinite(record?.saved) && record.saved <= Date.now()+60000 &&
        Date.now()-record.saved < lifetime && record.data && typeof record.data === 'object')
      return record as {saved:number; revision:string; data:unknown};
    localStorage.removeItem(key);
  } catch { /* unavailable storage or malformed record */ }
}

export function checkpoint(id:string|undefined,path:string) {
  const key=owner(id??'')+path;
  const enabled=!!id && validPath.test(path);
  let revision=enabled?read(key):undefined;
  let closed=false;
  return {
    initial:revision?.data,
    write(data:unknown) {
      if(!enabled || closed) return false;
      try {
        if(read(key)?.revision!==revision?.revision) return false;
        const next={saved:Date.now(),revision:crypto.randomUUID(),data};
        localStorage.setItem(key,JSON.stringify(next));
        window.dispatchEvent(new Event('exam-change'));
        revision=next;
        return true;
      } catch {return false;}
    },
    clear(){
      closed=true;
      try {
        if(enabled && read(key)?.revision===revision?.revision){
          localStorage.removeItem(key);
          window.dispatchEvent(new Event('exam-change'));
        }
      } catch { /* storage disabled */ }
    },
  };
}

export function recentExams(id:string) {
  const exams:{path:string;saved:number}[]=[];
  try {
    const keys=Object.keys(localStorage).filter(k=>k.startsWith(prefix));
    for(const key of keys){
      const record=read(key);
      const path=key.slice(owner(id).length);
      if(record && key.startsWith(owner(id)) && validPath.test(path))
        exams.push({path,saved:record.saved});
    }
  } catch { /* storage disabled */ }
  return exams.sort((a,b)=>b.saved-a.saved);
}
