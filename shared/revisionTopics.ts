// Only verified public Shorts belong here. Drafts and scheduled uploads stay in Studio.
export const topics = [
  {
    id: 'sets', exam: 'BECE', subject: 'Mathematics', label: 'BECE Maths',
    guide: 'bece-mathematics', slug: 'sets-and-venn-diagrams',
    name: 'Sets and Venn diagrams', heading: 'How to solve two-set Venn diagram questions',
    title: 'BECE Maths: Sets and Venn Diagram Questions',
    description: 'Learn how to find both, only and neither in BECE Maths. Follow a labelled Venn diagram, watch a Brilla Prep Short and solve three practice questions.',
    video: 'S-NyYX2EcIc', seconds: 31,
    prompt: 'Among 30 learners, 18 like rice, 16 like yam and 8 like both. How many like neither?',
  },
  {
    id: 'equations', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'simultaneous-equations',
    name: 'Simultaneous equations', heading: 'Solving simultaneous equations by elimination',
    title: 'WASSCE Core Maths: Simultaneous Equations',
    description: 'See when to add, subtract or multiply equations to eliminate a variable. Solve a WASSCE Core Maths example and try three questions with worked answers.',
    video: '9swjCsH5qvc', seconds: 26,
    prompt: 'Given that x + y = 10 and x − y = 2, find the value of x.',
  },
  {
    id: 'comparison', exam: 'WASSCE', subject: 'English Language', label: 'WASSCE English',
    guide: 'wassce-english-language', slug: 'simile-and-metaphor',
    name: 'Simile and metaphor', heading: 'Simile or metaphor? How to tell the difference',
    title: 'Simile and Metaphor Examples for WASSCE English',
    description: 'Compare similes and metaphors, spot when “like” is just a verb and learn how to explain the effect of a comparison in a WASSCE English answer.',
    video: '0wamtR_-zbY', seconds: 29,
    prompt: 'Which figure of speech is used in “The soldier fought like a lion”?',
  },
  {
    id: 'water', exam: 'NSMQ', subject: 'Chemistry', label: 'NSMQ Chemistry',
    guide: 'nsmq-chemistry', slug: 'chemical-bonding-in-water',
    name: 'Chemical bonding in water', heading: 'What holds a water molecule together?',
    title: 'NSMQ Chemistry: Covalent and Hydrogen Bonds in Water',
    description: 'Distinguish bonds within H₂O from attractions between molecules. Use a labelled diagram and three NSMQ speed questions with explained answers.',
    video: 'y14GJjam67Y', seconds: 25,
    prompt: 'What type of bond holds the atoms together within a water molecule?',
  },
] as const

export type Topic = typeof topics[number]
export const topicPath = (t: Topic) => '/revision/' + t.guide + '/' + t.slug + '/'
export const shortUrl = (t: Topic) => 'https://www.youtube.com/shorts/' + t.video
export const parentPath = (t: Topic) => t.exam === 'NSMQ' ? '/nsmq' : '/revision/' + t.guide + '/'
export const examPath = (t: Topic) => t.exam === 'NSMQ' ? '/nsmq' : '/' + t.exam.toLowerCase() + '-2027'
export const topicFor = (path: string) => topics.find(t => topicPath(t) === path)

export function referral(search: string) {
  const ref = new URLSearchParams(search).get('ref')
  return ref && /^[\w-]{1,64}$/.test(ref) ? '?ref=' + ref : ''
}

export function practicePath(t: Topic, search: string) {
  const params = new URLSearchParams(referral(search))
  params.set('exam', t.exam)
  params.set('subject', t.subject)
  if (t.exam !== 'NSMQ') params.set('quick', '1')
  return '/readiness?' + params
}
