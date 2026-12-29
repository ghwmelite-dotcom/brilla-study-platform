// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ResetPasswordPage } from './ResetPasswordPage';

const service = vi.hoisted(()=>({resetPassword:vi.fn(), logout:vi.fn(), reset:vi.fn(), isVerified:true, token:'challenge'}));
vi.mock('@/lib/api',()=>({api:service}));
vi.mock('@/hooks/useTurnstile',()=>({useTurnstile:()=>service}));
vi.mock('@/components/common/Turnstile',()=>({Turnstile:()=>null}));
vi.mock('@/stores/authStore',()=>({useAuthStore:(select:(s:typeof service)=>unknown)=>select(service)}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot>;
let node: HTMLDivElement;
beforeEach(()=>{
  vi.resetAllMocks();
  service.isVerified=true;
  node=document.createElement('div');
  document.body.appendChild(node);
  root=createRoot(node);
});
afterEach(()=>{
  act(()=>root.unmount());
  node.remove();
});
function render(query='?token=fixture') {
  act(()=>root.render(<MemoryRouter initialEntries={['/reset-password'+query]}><ResetPasswordPage /></MemoryRouter>));
}
function fill(first='Example123',second=first) {
  act(()=>node.querySelectorAll('input').forEach((field,i)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,i?second:first);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }));
}
const submit=()=>node.querySelector<HTMLButtonElement>('button[type=submit]')!;

it('blocks missing reset links',()=>{
  render('');
  expect(node.textContent).toContain('Invalid Reset Link');
  expect(node.querySelector('form')).toBeNull();
});

it('blocks weak and mismatched passwords and allows visibility toggling',()=>{
  render();
  fill('short');
  expect(submit().disabled).toBe(true);
  fill('Example123','Example456');
  expect(submit().disabled).toBe(true);
  expect(node.textContent).toContain('Passwords do not match');
  act(()=>node.querySelectorAll<HTMLButtonElement>('button[aria-label^="Show"]').forEach(b=>b.click()));
  expect(node.querySelectorAll('input[type=text]')).toHaveLength(2);
  expect(service.resetPassword).not.toHaveBeenCalled();
});

it('requires a verified challenge before submission',()=>{
  service.isVerified=false;
  render();
  fill();
  expect(submit().disabled).toBe(true);
});

it('clears browser auth only after successful reset',async()=>{
  service.resetPassword.mockResolvedValue({success:true});
  render();
  fill();
  await act(async()=>submit().click());
  expect(service.resetPassword).toHaveBeenCalledWith('fixture','Example123','challenge');
  expect(service.logout).toHaveBeenCalledTimes(1);
  expect(node.textContent).toContain('Password Reset Successfully');
  expect(node.querySelector('form')).toBeNull();
});

it.each(['expired','offline'])('resets challenge and preserves auth on %s failure',async reason=>{
  if(reason==='expired') service.resetPassword.mockResolvedValue({success:false,error:reason});
  else service.resetPassword.mockRejectedValue(new Error(reason));
  render();
  fill();
  await act(async()=>submit().click());
  expect(node.querySelector('[role=alert]')?.textContent).toContain(reason);
  expect(service.reset).toHaveBeenCalledOnce();
  expect(service.logout).not.toHaveBeenCalled();
});
