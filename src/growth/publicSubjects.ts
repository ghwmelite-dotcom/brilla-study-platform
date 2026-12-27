import {subjectsFor} from '../../shared/readiness';

// Leave saved-plan decoding intact even if the public pilot is paused.
export function publicSubjects(exam:string){
 return subjectsFor(exam).filter(s=>s!=='Agricultural Science'||import.meta.env.VITE_P101_GUIDES==='true');
}
