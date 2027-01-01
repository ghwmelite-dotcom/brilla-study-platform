// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { it, expect } from 'vitest'
import { PartnerActivity } from '../../components/affiliate/PartnerActivity'

(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true

it('keeps clicks separate from paid conversions and formats commission in cedis',()=>{
  const div=document.createElement('div')
  const root=createRoot(div)
  const days=Array.from({length:14},(_,i)=>({
    day:'2027-01-'+String(i+1).padStart(2,'0'),clicks:12,signups:4,payments:1,pesewas:1234
  }))
  try {
    act(()=>root.render(<PartnerActivity days={days}/>))
    const totals=Array.from(div.querySelectorAll('button strong'),el=>el.textContent)
    expect(totals).toEqual(['168','56','14','GH₵172.76'])
    expect(div.querySelectorAll('tbody tr')).toHaveLength(14)
    act(()=>div.querySelectorAll('button')[3].click())
    act(()=>div.querySelectorAll('button')[4].click())
    expect(div.querySelector('[aria-live]')?.textContent).toContain('1 Jan · Commission GH₵12.34')
  } finally {act(()=>root.unmount())}
})
