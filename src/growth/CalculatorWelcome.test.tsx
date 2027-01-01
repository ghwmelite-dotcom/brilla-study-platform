// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CalculatorWelcome} from './StudyTerm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?:boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root:Root;
let container:HTMLDivElement;
function mount(blocked=false){
  act(()=>root.render(<MemoryRouter><CalculatorWelcome blocked={blocked}/></MemoryRouter>));
}
function wait(ms=6500){act(()=>{vi.advanceTimersByTime(ms);});}
beforeEach(()=>{
  vi.useFakeTimers();
  localStorage.clear();
  container=document.createElement('div');
  document.body.appendChild(container);
  root=createRoot(container);
});
afterEach(()=>{
  act(()=>root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('offers a one-time five-month review and leaves keyboard focus in place',()=>{
  mount();
  wait(6499);
  expect(container.childElementCount).toBe(0);
  wait(1);
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/pricing?months=5');
  expect(container.textContent).toContain('GH₵250');
  expect(container.textContent).toContain('Accra');
  expect(document.activeElement).toBe(document.body);
  act(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})));
  expect(container.childElementCount).toBe(0);
  act(()=>root.render(null));
  mount();
  wait();
  expect(container.childElementCount).toBe(0);
});
it('waits for an unobstructed page and can be closed by touch',()=>{
  mount(true);
  wait();
  expect(container.childElementCount).toBe(0);
  mount();
  wait();
  act(()=>container.querySelector('button')!.click());
  expect(container.childElementCount).toBe(0);
});
it('does not interrupt a dialog or repeatedly prompt when storage is blocked',()=>{
  const dialog=document.createElement('dialog');
  document.body.appendChild(dialog);
  dialog.open=true;
  mount();
  wait();
  expect(container.childElementCount).toBe(0);
  dialog.remove();
  mount(true);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{ throw Error('storage disabled'); });
  mount();
  wait();
  expect(container.childElementCount).toBe(0);
});
