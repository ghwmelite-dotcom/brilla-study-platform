// Only verified public Shorts belong here. Drafts and scheduled uploads stay in Studio.
export const videoTopics = [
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

export const topics = [
  ...videoTopics,
  {
    id: 'percent', exam: 'BECE', subject: 'Mathematics', label: 'BECE Maths',
    guide: 'bece-mathematics', slug: 'percentage-change',
    name: 'Percentage change', heading: 'How to calculate percentage change',
    title: 'BECE Maths – Percentage change', description: 'Compare percentage increases and decreases using a school club example. Learn which number to divide by, then check three BECE Maths answers.',
    video: null, seconds: null,
    prompt: 'A school club grows from 40 members to 50. What is the percentage increase?',
  },
  {
    id: 'indices', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'fractional-indices',
    name: 'Fractional indices', heading: 'How to evaluate fractional indices',
    title: 'WASSCE Core Maths – Fractional indices', description: 'Use the denominator to choose a root and the numerator to find the power. Work through 64 raised to two thirds and practise three WASSCE questions.',
    video: null, seconds: null,
    prompt: 'Evaluate 64 raised to the power 2/3 without a calculator.',
  },
  {
    id: 'squares', exam: 'NSMQ', subject: 'Mathematics', label: 'NSMQ Maths',
    guide: 'nsmq-mathematics', slug: 'difference-of-squares',
    name: 'Difference of squares', heading: 'Multiply near numbers in a speed race',
    title: 'NSMQ Maths – Difference of squares', description: 'Calculate 98 × 102 in your head using the difference of two squares. Find the midpoint and practise three NSMQ speed questions with solutions.',
    video: null, seconds: null,
    prompt: 'Give yourself ten seconds. What is 98 times 102?',
  },
  {
    id: 'ratio', exam: 'BECE', subject: 'Mathematics', label: 'BECE Maths',
    guide: 'bece-mathematics', slug: 'sharing-in-a-ratio',
    name: 'Sharing in a ratio', heading: 'How to share a quantity in a ratio',
    title: 'BECE Maths – Sharing in a ratio', description: 'Divide exercise books in the ratio 3 to 4. Find one part, calculate each share and check your answer with three BECE ratio questions.',
    video: null, seconds: null,
    prompt: 'A class shares 84 exercise books between two teams in the ratio 3 to 4. How many books are in the larger share?',
  },
  {
    id: 'roots', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'quadratic-equations',
    name: 'Quadratic equations', heading: 'Solve quadratic equations by factorisation',
    title: 'WASSCE Core Maths – Quadratic equations', description: 'Find the roots of a quadratic equation by matching the sum and product, then check the signs by substitution. Try three WASSCE Core Maths questions.',
    video: null, seconds: null,
    prompt: 'Solve x² + 2x − 15 = 0 by factorisation.',
  },
  {
    id: 'angles', exam: 'BECE', subject: 'Mathematics', label: 'BECE Maths',
    guide: 'bece-mathematics', slug: 'angles-in-triangles',
    name: 'Angles in triangles', heading: 'Find missing angles in an isosceles triangle',
    title: 'BECE Maths – Angles in triangles', description: 'Work out both base angles from the angle between equal sides. Use the angle sum of a triangle and practise three BECE Maths questions.',
    video: null, seconds: null,
    prompt: 'An isosceles triangle has a 38° angle between its equal sides. Find each base angle.',
  },
  {
    id: 'trig', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'right-triangle-trigonometry',
    name: 'Right triangle trigonometry', heading: 'Use sine to find a ladder’s vertical reach',
    title: 'WASSCE Core Maths – Right triangle trigonometry', description: 'Choose between sine and cosine in WASSCE trigonometry. Find a ladder’s height above the ground and practise with three right triangle problems.',
    video: null, seconds: null,
    prompt: 'A 10 m ladder makes a 60° angle with level ground. How high up a vertical wall does it reach?',
  },
  {
    id: 'speed', exam: 'NSMQ', subject: 'Physics', label: 'NSMQ Physics',
    guide: 'nsmq-physics', slug: 'average-speed',
    name: 'Average speed', heading: 'Average speed over equal distances',
    title: 'NSMQ Physics – Average speed', description: 'Calculate average speed when a cyclist travels at two different speeds. Compare journey times and solve three NSMQ Physics questions.',
    video: null, seconds: null,
    prompt: 'A cyclist covers the first 3 km at 12 km/h and the next 3 km at 6 km/h. Find the average speed for the whole trip.',
  },
  {
    id: 'median', exam: 'BECE', subject: 'Mathematics', label: 'BECE Maths',
    guide: 'bece-mathematics', slug: 'mean-and-median',
    name: 'Mean and median', heading: 'How one large value changes the mean',
    title: 'BECE Maths – Mean and median', description: 'Compare mean and median using a class reading record. See why one unusual value can change the mean and learn what to do with two middle values.',
    video: null, seconds: null,
    prompt: 'Five pupils read 2, 3, 3, 4 and 18 books. Which is higher, the mean or the median?',
  },
] as const

export type Topic = typeof topics[number]
export const topicPath = (t: Topic) => '/revision/' + t.guide + '/' + t.slug + '/'
export const shortUrl = (t: typeof videoTopics[number]) => 'https://www.youtube.com/shorts/' + t.video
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
