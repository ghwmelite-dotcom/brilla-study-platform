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
  for (const topic of topics) {
    it('offers a complete offline lesson for ' + topic.name, () => {
      const doc = new DOMParser().parseFromString(renderToStaticMarkup(<TopicArticle topic={topic}/>), 'text/html')
      expect(doc.querySelector('h1')?.textContent).toBe(topic.heading)
      expect(doc.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe(shortUrl(topic))
      expect(doc.querySelectorAll('iframe, video, script')).toHaveLength(0)
      const checks = lessons[topic.id].checks
      expect(checks).toHaveLength(3)
      for (const check of checks) {
        expect(new Set(check.options).size).toBe(3)
        expect(doc.body.textContent).toContain(check.options[check.correct] + '. ' + check.reason)
      }
      for (const enabled of [true, false]) {
        const pages = searchPages(enabled)
        const page = pageFor(topicPath(topic), pages)!
        expect(page.heading).toBe(topic.heading)
        expect(JSON.stringify(structured(page))).toContain(shortUrl(topic))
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
