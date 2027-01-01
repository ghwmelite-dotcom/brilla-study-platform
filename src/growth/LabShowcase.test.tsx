// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { LabShowcase } from './LabShowcase'
import { getExperimentBySlug } from '../data/experiments'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it.each([
  ['Chemistry', 'Too high', 'acid-base-titration'],
  ['Biology', 'Cell wall', 'microscope-use'],
  ['Physics', 'A complete path', 'ohms-law'],
])('runs the %s demo offline and links to its real lab', (subject, answer, slug) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  localStorage.setItem('brilla:library-lite', '1')
  const el = document.createElement('div')
  const root = createRoot(el)
  const go = vi.fn()
  act(() => root.render(<LabShowcase onContinue={go}/>))
  const click = (button: HTMLButtonElement) => act(() => button.click())
  const subjects = [...el.querySelectorAll<HTMLButtonElement>('.vl-subjects button')]
  click(subjects.find(b => b.textContent?.startsWith(subject))!)
  expect(el.querySelector('[data-lite="true"]')).toBeTruthy()
  const run = () => click(el.querySelector<HTMLButtonElement>('.vl-action')!)
  run()
  const choices = [...el.querySelectorAll<HTMLButtonElement>('.vl-options button')]
  click(choices.find(b => b.textContent !== answer)!)
  expect(el.querySelector('[role=status]')?.textContent).toContain('Try again')
  click(choices.find(b => b.textContent === answer)!)
  expect(el.querySelector('[role=status]')?.textContent).toContain('Correct!')
  click(el.querySelector<HTMLButtonElement>('.vl-go')!)
  expect(go).toHaveBeenCalledWith(slug)
  expect(getExperimentBySlug(slug)?.slug).toEqual(slug)
  click(el.querySelector<HTMLButtonElement>('[aria-label="Reset experiment"]')!)
  expect(el.querySelector('.vl-options')).toBeNull()
  run()
  click(subjects.find(b => !b.textContent?.startsWith(subject))!)
  expect(el.querySelector('.vl-options')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
  act(() => root.unmount())
})
