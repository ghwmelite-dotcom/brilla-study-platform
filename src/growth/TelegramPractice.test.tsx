// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import TelegramPage, { TelegramPractice } from './TelegramPractice'
import { daily } from '../../shared/community-daily'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function render(standalone = false, reduce = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
  const disconnect = vi.fn()
  const observe = vi.fn()
  let enter: () => void
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (events: {isIntersecting: boolean}[]) => void) {
      enter = () => cb([{ isIntersecting: true }])
    }
    observe = observe
    disconnect = disconnect
  })
  const el = document.createElement('div')
  const root = createRoot(el)
  act(() => root.render(standalone ? <TelegramPage /> : <TelegramPractice />))
  return { el, observe, disconnect, enter: () => enter(), unmount: () => act(() => root.unmount()) }
}

it('uses a public bot link and lets guests practise without submitting anything', () => {
  const send = vi.fn()
  vi.stubGlobal('fetch', send)
  const { el, enter, disconnect, unmount } = render()
  expect(el.querySelector('a[href^="https://t.me/"]')?.getAttribute('href')).toBe('https://t.me/BrillaPrepCommunityBot')
  expect(el.querySelector('a[href="/telegram/"]')).toBeTruthy()
  expect(el.querySelector('h1')).toBeNull()
  enter()
  expect(el.querySelector('.tg-arrive')).toBeTruthy()
  expect(disconnect).toHaveBeenCalledOnce()
  const buttons = el.querySelectorAll('button')
  act(() => buttons[0].click())
  expect(el.querySelector('[role="status"]')?.textContent).toContain(daily[0].why)
  act(() => buttons[daily[0].key].click())
  expect(el.querySelector('[role="status"]')?.textContent).toContain('Correct!')
  act(() => buttons[3].click())
  expect(el.textContent).toContain(daily[1].question)
  expect(el.querySelector('[aria-pressed="true"]')).toBeNull()
  expect(send).not.toHaveBeenCalled()
  unmount()
})

it.each(['reduced motion','data saver'])('keeps the quiz available with %s', mode => {
  if (mode === 'data saver') localStorage.setItem('brilla:library-lite', '1')
  const { el, observe, unmount } = render(true, mode === 'reduced motion')
  expect(observe).not.toHaveBeenCalled()
  expect(el.querySelectorAll('h1')).toHaveLength(1)
  expect(el.querySelector('a[href="/study-minute"]')).toBeTruthy()
  expect(el.querySelectorAll('[aria-pressed]')).toHaveLength(3)
  unmount()
})
