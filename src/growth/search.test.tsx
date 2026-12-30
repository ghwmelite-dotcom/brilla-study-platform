// @vitest-environment jsdom
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import {expect,it,vi} from 'vitest'
import {subjectsFor} from '../../shared/readiness'
import {pageFor,searchPages,speedRound,visibleGuides} from '../../shared/searchPages'
import {SearchHead} from './SearchHead'
import {channel} from './Visit'

vi.mock('@/lib/api',()=>({api:{post:vi.fn()}}))
vi.mock('@/stores/authStore',()=>({useAuthStore:vi.fn()}))
;(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true

it('links only supported subjects and keeps the optional pilot separate',()=>{
  for(const guide of visibleGuides(true))expect(subjectsFor(guide.exam)).toContain(guide.subject)
  for(const [subject] of speedRound)expect(subjectsFor('NSMQ')).toContain(subject)
  const pages=searchPages(false)
  expect(pageFor('/exam-countdown',pages)?.path).toBe('/exam-timetable')
  expect(pageFor('/revision/wassce-agricultural-science/',pages)).toBeUndefined()
  expect(pageFor('/revision/wassce-agricultural-science/',searchPages(true))).toBeDefined()
  expect(pageFor('/revision/unknown/',pages)).toBeUndefined()
})

it('credits Google Search without overriding campaigns or referrals',()=>{
  const referrer=vi.spyOn(document,'referrer','get').mockReturnValue('https://www.google.com.gh/')
  try {
    expect(channel(new URLSearchParams())).toBe('google')
    expect(channel(new URLSearchParams('ref=abc'))).toBe('referral')
    expect(channel(new URLSearchParams('utm_source=youtube'))).toBe('youtube')
    referrer.mockReturnValue('https://google.com.invalid/')
    expect(channel(new URLSearchParams())).toBe('direct')
  } finally {referrer.mockRestore()}
})

it('strips tracking parameters from search metadata and removes it when visiting login',async()=>{
  const root=createRoot(document.createElement('div'))
  history.replaceState({},'','/nsmq?ref=abc')
  const robots=document.createElement('meta')
  robots.name='robots'
  document.head.append(robots)
  try {
    await act(async()=>root.render(<BrowserRouter><SearchHead/></BrowserRouter>))
    expect(document.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe('https://brillaprep.org/nsmq')
    expect(document.querySelector('#brilla-schema')?.textContent).not.toContain('ref=abc')
    await act(async()=>{
      history.pushState({},'','/login')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(document.querySelector('link[rel=canonical],#brilla-schema')).toBeNull()
    expect(robots.content).toMatch(/^noindex/)
  } finally {
    await act(async()=>root.unmount())
    robots.remove()
    history.replaceState({},'','/')
  }
})
