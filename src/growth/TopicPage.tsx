import { useLocation } from 'react-router-dom'
import { topicFor } from '../../shared/revisionTopics'
import { TopicArticle } from './TopicArticle'
import { track } from './Visit'

export default function TopicPage() {
  const { pathname, search } = useLocation()
  const topic = topicFor(pathname.replace(/\/+$/, '') + '/', import.meta.env.VITE_P101_GUIDES === 'true')
  if (!topic) return <main id="main-content"><h1>Topic not found</h1><a href="/">Choose an exam</a></main>
  return <TopicArticle key={topic.id} topic={topic} search={search} interactive
    onPractice={() => void track('guide_start', false, topic.subject, topic.exam)} />
}
