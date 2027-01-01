// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { guides } from '../../shared/guides'
import { sample, subjectsFor } from '../../shared/readiness'
import { pageFor, searchPages, structured } from '../../shared/searchPages'
import { parentPath, practicePath, shortUrl, topicPath, topics } from '../../shared/revisionTopics'
import { lessons } from './topicLessons'
import { TopicArticle } from './TopicArticle'

describe('Topic lessons', () => {
  it('connects the public Shorts to their actual subjects', () => {
    expect(Object.fromEntries(topics.map(t => [t.id, t.video]))).toMatchObject({
      sets: 'S-NyYX2EcIc', equations: '9swjCsH5qvc', comparison: '0wamtR_-zbY', water: 'y14GJjam67Y',
    })
    expect(new Set(topics.map(topicPath)).size).toBe(topics.length)
  })
  it('preserves the reviewed answers and internal reading links for the first written batch', () => {
    const answers = {
      percent: ["20%","25%","92"],
      indices: ["27","125","4"],
      squares: ["2,491","399","9,984"],
      ratio: ["36","GH₵75","35"],
      roots: ["4 and −3","3 and 4","x² − 3x − 10 = 0"],
      angles: ["52°","40°","70°"],
      trig: ["6 m","5 m","2√2 m"],
      speed: ["5⅓ km/h","40 km/h","9 km/h"],
      median: ["Mean 4, median 3","5","10"],
    }
    for (const [id, key] of Object.entries(answers)) {
      const topic = topics.find(t => t.id === id)!
      expect(topic.video).toBeNull()
      const lesson = lessons[topic.id]
      expect(lesson.checks.map(c => c.options[c.correct])).toEqual(key)
      expect(lesson.board).toHaveLength(4)
      expect(topics.map(topicPath)).toContain(lesson.reading[1])
    }
  })
  it('checks the second written batch against independently solved answers', () => {
    const expected = {
      probability: ["3/10","4/25","4/15"],
      isotopes: ["True","18","6p 6n and 6p 7n"],
      agreement: ["are","is","are"],
      sequences: ["39","5","3"],
      adverbs: ["softly","politely","fast"],
      concord: ["was","have collected","has"],
      circuits: ["Both go out","It goes out","A only"],
      transpiration: ["The vapour gradient becomes smaller","Cohesion between water molecules","Water loss decreases"],
    }
    for (const [id, answers] of Object.entries(expected)) {
      const topic = topics.find(t => t.id === id)!
      const lesson = lessons[topic.id]
      expect(topic.video).toBeNull()
      expect(lesson.checks.map(c => c.options[c.correct])).toEqual(answers)
      expect(lesson.board).toHaveLength(4)
      expect(pageFor(lesson.reading[1], searchPages(false))).toBeDefined()
    }
  })
  it('verifies all 27 answers and reading links for the final written batch', () => {
    const expected = {
      enzymes: ["No","At the active site","Cooling reduced molecular motion"],
      moles: ["33 g","2 mol","100 g/mol"],
      remainders: ["0","1","5"],
      spreadsheets: ["=AVERAGE(B2:B5)","=SUM(C3:C5)","32"],
      resistance: ["4 Ω","3 Ω","9 Ω"],
      energy: ["40 J","120 J","3 m"],
      scale: ["5.5 cm","20 km","1 to 200,000"],
      drainage: ["They improve root aeration","Water stands in the root zone for days","Aerobic respiration"],
      acids: ["1,000 to 1","1 to 100","It increases tenfold"],
    }
    for (const [id, answers] of Object.entries(expected)) {
      const topic = topics.find(t => t.id === id)!
      const lesson = lessons[topic.id]
      expect(topic.video).toBeNull()
      expect(lesson.checks.map(c => c.options[c.correct])).toEqual(answers)
      expect(lesson.board).toHaveLength(4)
      expect(pageFor(lesson.reading[1], searchPages(true))).toBeDefined()
    }
  })
  for (const topic of topics) {
    it('offers a complete offline lesson for ' + topic.name, () => {
      const doc = new DOMParser().parseFromString(renderToStaticMarkup(<TopicArticle topic={topic}/>), 'text/html')
      expect(doc.querySelector('h1')?.textContent).toBe(topic.heading)
      if (!topic.video) expect(doc.querySelector('a[target="_blank"]')).toBeNull()
      else expect(doc.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe(shortUrl(topic))
      expect(doc.querySelectorAll('iframe, video, script')).toHaveLength(0)
      const checks = lessons[topic.id].checks
      expect(checks).toHaveLength(3)
      for (const check of checks) {
        expect(new Set(check.options).size).toBe(3)
        expect(doc.body.textContent).toContain(check.options[check.correct] + '. ' + check.reason)
      }
      for (const enabled of [true, false]) {
        const pages = searchPages(enabled)
        if (!enabled && topic.subject === 'Agricultural Science') {
          expect(pageFor(topicPath(topic), pages)).toBeUndefined()
          expect(pageFor(parentPath(topic), pages)).toBeUndefined()
          continue
        }
        const page = pageFor(topicPath(topic), pages)!
        expect(page.heading).toBe(topic.heading)
        const schema = JSON.stringify(structured(page))
        if (topic.video) expect(schema).toContain(shortUrl(topic))
        else expect(schema).not.toContain('youtube.com/shorts/')
        expect(pageFor(parentPath(topic), pages)).toBeDefined()
      }
    })
    it('routes ' + topic.label + ' to subject practice and preserves a valid referral only', () => {
      if (topic.exam !== 'NSMQ') expect(guides.find(g => g.slug === topic.guide)?.subject).toBe(topic.subject)
      expect(subjectsFor(topic.exam)).toContain(topic.subject)
      const query = new URL(practicePath(topic, '?ref=school_123&utm_source=youtube'), 'https://brillaprep.org').searchParams
      expect(query.get('ref')).toBe('school_123')
      expect(query.has('utm_source')).toBe(false)
      expect(query.get('subject')).toBe(topic.subject)
      expect(query.get('exam')).toBe(topic.exam)
      const count = topic.exam === 'NSMQ' ? 10 : 5
      expect(query.has('quick')).toBe(count === 5)
      expect(sample(topic.exam,topic.subject,count)).toHaveLength(count)
      expect(practicePath(topic, '?ref=bad%20name')).not.toContain('ref=')
    })
  }
})
