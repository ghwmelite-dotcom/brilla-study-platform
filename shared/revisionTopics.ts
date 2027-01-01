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
    id: 'enzymes', exam: 'NSMQ', subject: 'Biology', label: 'NSMQ Biology',
    guide: 'nsmq-biology', slug: 'enzyme-denaturation',
    name: 'Enzyme denaturation', heading: 'Why can heating slow an enzyme even after cooling?',
    title: 'NSMQ Biology – Enzyme denaturation', description: 'Explain how heat can change an enzyme’s active site. Compare cooling with denaturation and try three NSMQ Biology speed questions.',
    video: null, seconds: null,
    prompt: 'Why can an enzyme work more slowly after strong heating even when it returns to its original temperature?',
  },
  {
    id: 'moles', exam: 'WASSCE', subject: 'Chemistry', label: 'WASSCE Chemistry',
    guide: 'wassce-chemistry', slug: 'mass-and-moles',
    name: 'Mass and moles', heading: 'How many moles are in 11 g of carbon dioxide?',
    title: 'WASSCE Chemistry – Mass and moles', description: 'Calculate the molar mass of carbon dioxide and convert between grams and moles. Practise both directions with three WASSCE Chemistry questions.',
    video: null, seconds: null,
    prompt: 'How many moles are in 11 g of carbon dioxide? Use relative atomic masses C = 12 and O = 16.',
  },
  {
    id: 'remainders', exam: 'NSMQ', subject: 'Mathematics', label: 'NSMQ Maths',
    guide: 'nsmq-mathematics', slug: 'remainders',
    name: 'Remainders', heading: 'How to find the remainder of a sum of squares',
    title: 'NSMQ Maths – Remainders', description: 'Use nearby multiples to find remainders quickly. Compare two ways to divide a sum of squares by five in this NSMQ Maths speed lesson.',
    video: null, seconds: null,
    prompt: 'What is the remainder when (7² + 8²) is divided by 5?',
  },
  {
    id: 'spreadsheets', exam: 'BECE', subject: 'Computing', label: 'BECE Computing',
    guide: 'bece-computing', slug: 'spreadsheet-formulas',
    name: 'Spreadsheet formulas', heading: 'How to add and average a range of cells',
    title: 'BECE Computing – Spreadsheet formulas', description: 'Use SUM and AVERAGE in BECE Computing. Read a spreadsheet range, check a total by hand and find the error when a formula skips cells.',
    video: null, seconds: null,
    prompt: 'Cells B2 to B5 hold 8, 10, 7 and 5. Which formula adds all four values in one continuous range?',
  },
  {
    id: 'resistance', exam: 'WASSCE', subject: 'Physics', label: 'WASSCE Physics',
    guide: 'wassce-physics', slug: 'parallel-resistance',
    name: 'Parallel resistance', heading: 'How to calculate resistance in parallel',
    title: 'WASSCE Physics – Parallel resistance', description: 'Calculate the equivalent resistance of two parallel resistors. Check your answer against the smaller resistor and practise WASSCE Physics calculations.',
    video: null, seconds: null,
    prompt: 'A 6 Ω resistor and a 3 Ω resistor are connected in parallel. Find the equivalent resistance.',
  },
  {
    id: 'energy', exam: 'NSMQ', subject: 'Physics', label: 'NSMQ Physics',
    guide: 'nsmq-physics', slug: 'kinetic-energy-in-free-fall',
    name: 'Kinetic energy in free fall', heading: 'How much kinetic energy does a falling ball gain?',
    title: 'NSMQ Physics – Kinetic energy in free fall', description: 'Use conservation of energy to calculate the kinetic energy gained in free fall. Check the units and solve three NSMQ Physics speed questions.',
    video: null, seconds: null,
    prompt: 'A 2 kg ball falls 5 m from rest. Ignore air resistance and use g = 10 m/s². How much kinetic energy does it gain?',
  },
  {
    id: 'scale', exam: 'BECE', subject: 'Social Studies', label: 'BECE Social Studies',
    guide: 'bece-social-studies', slug: 'map-scale',
    name: 'Map scale', heading: 'Convert map measurements to ground distances',
    title: 'BECE Social Studies – Map scale', description: 'Use a map scale to convert centimetres to kilometres and back. Check the units and practise three BECE Social Studies map questions.',
    video: null, seconds: null,
    prompt: 'One centimetre on a map represents 2 kilometres. Two villages are 3.5 cm apart on the map. What is the straight-line distance?',
  },
  {
    id: 'drainage', exam: 'WASSCE', subject: 'Agricultural Science', label: 'WASSCE Agricultural Science',
    guide: 'wassce-agricultural-science', slug: 'waterlogging-and-drainage',
    name: 'Waterlogging and drainage', heading: 'Why can crops wilt in waterlogged soil?',
    title: 'WASSCE Agricultural Science – Waterlogging and drainage', description: 'Connect soil air spaces, root respiration and wilting after rain. Explain drainage and raised beds in three WASSCE Agricultural Science questions.',
    video: null, seconds: null,
    prompt: 'A field stays waterlogged after rain. Why can crops wilt even though there is water around their roots?',
  },
  {
    id: 'acids', exam: 'NSMQ', subject: 'Chemistry', label: 'NSMQ Chemistry',
    guide: 'nsmq-chemistry', slug: 'ph-and-hydrogen-ion-concentration',
    name: 'pH and hydrogen ions', heading: 'How does pH change the hydrogen ion concentration ratio?',
    title: 'NSMQ Chemistry – pH and hydrogen ions', description: 'Compare hydrogen ion concentrations in dilute solutions. Calculate a pH ratio in the requested order and try three NSMQ Chemistry questions.',
    video: null, seconds: null,
    prompt: 'Two dilute aqueous solutions have pH values of 3 and 5. What is the approximate ratio of the hydrogen ion concentration in the pH 3 solution to that in the pH 5 solution?',
  },
  {
    id: 'probability', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'probability-without-replacement',
    name: 'Probability without replacement', heading: 'How to calculate probability without replacement',
    title: 'WASSCE Core Maths – Probability without replacement', description: 'Draw two beads from a bag and see why the second probability changes. Compare draws with and without replacement in three WASSCE Core Maths questions.',
    video: null, seconds: null,
    prompt: 'A bag contains three red beads and two blue beads. Two beads are drawn at random, one after the other, without replacement. What is the probability that both are blue?',
  },
  {
    id: 'isotopes', exam: 'NSMQ', subject: 'Chemistry', label: 'NSMQ Chemistry',
    guide: 'nsmq-chemistry', slug: 'isotopes-and-mass-number',
    name: 'Isotopes and mass number', heading: 'Can two atoms of one element have different masses?',
    title: 'NSMQ Chemistry – Isotopes and mass number', description: 'Compare carbon-12 and carbon-14. Distinguish mass number, atomic number and charge before trying three NSMQ Chemistry speed questions.',
    video: null, seconds: null,
    prompt: 'True or false? Two neutral atoms of the same element must have the same mass number.',
  },
  {
    id: 'agreement', exam: 'BECE', subject: 'English Language', label: 'BECE English',
    guide: 'bece-english-language', slug: 'subject-verb-agreement',
    name: 'Subject–verb agreement', heading: 'Should the verb agree with “basket” or “oranges”?',
    title: 'BECE English – Subject–verb agreement', description: 'Learn to find the head noun in a BECE English sentence. Choose is or are and practise with three questions that put another noun beside the verb.',
    video: null, seconds: null,
    prompt: 'Choose is or are. The basket of oranges ___ on the table.',
  },
  {
    id: 'sequences', exam: 'WASSCE', subject: 'Mathematics', label: 'WASSCE Core Maths',
    guide: 'wassce-mathematics', slug: 'arithmetic-sequences',
    name: 'Arithmetic sequences', heading: 'Find the first term of an arithmetic sequence',
    title: 'WASSCE Core Maths – Arithmetic sequences', description: 'Find the common difference from two non-consecutive terms. Work backwards to the first term and test your method on three WASSCE Core Maths problems.',
    video: null, seconds: null,
    prompt: 'The third term of an arithmetic sequence is 11 and the seventh term is 27. Find the first term.',
  },
  {
    id: 'adverbs', exam: 'BECE', subject: 'English Language', label: 'BECE English',
    guide: 'bece-english-language', slug: 'adverbs-of-manner',
    name: 'Adverbs of manner', heading: 'Which word tells you how an action happened?',
    title: 'BECE English – Adverbs of manner', description: 'Identify adverbs of manner in BECE English. Compare how and when in the same sentence, then try three examples with explained answers.',
    video: null, seconds: null,
    prompt: 'In the sentence “Akosua carefully folded the cloth”, which word describes how the action was done?',
  },
  {
    id: 'concord', exam: 'WASSCE', subject: 'English Language', label: 'WASSCE English',
    guide: 'wassce-english-language', slug: 'concord-each-and-every',
    name: 'Concord with each and every', heading: 'Which verb follows “each of” and “every”?',
    title: 'WASSCE English – Concord with each and every', description: 'Practise WASSCE English concord with each and every. Compare a singular subject with a plural subject followed by each in three worked questions.',
    video: null, seconds: null,
    prompt: 'Choose has or have. Each of the runners ___ collected a number.',
  },
  {
    id: 'circuits', exam: 'BECE', subject: 'Integrated Science', label: 'BECE Integrated Science',
    guide: 'bece-integrated-science', slug: 'series-and-parallel-circuits',
    name: 'Series and parallel circuits', heading: 'Why does one bulb stay on in a parallel circuit?',
    title: 'BECE Integrated Science – Series and parallel circuits', description: 'Follow the paths through two bulbs connected to a cell. Predict what changes when a branch or a shared switch opens in BECE Integrated Science.',
    video: null, seconds: null,
    prompt: 'Two bulbs are connected in separate parallel branches across a working cell. If one bulb is removed, does the other stay on?',
  },
  {
    id: 'transpiration', exam: 'WASSCE', subject: 'Biology', label: 'WASSCE Biology',
    guide: 'wassce-biology', slug: 'transpiration-pull',
    name: 'Transpiration pull', heading: 'How does water loss pull water up a stem?',
    title: 'WASSCE Biology – Transpiration pull', description: 'Trace water from the xylem to the air through a leaf. Explain cohesion, tension and the effect of humidity in three WASSCE Biology practice questions.',
    video: null, seconds: null,
    prompt: 'A leafy shoot loses water through its stomata. Explain how this helps draw water up the stem.',
  },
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
export const visibleTopics = (agriculture: boolean) => topics.filter(t => agriculture || t.subject !== 'Agricultural Science')
export const topicFor = (path: string, agriculture = true) => visibleTopics(agriculture).find(t => topicPath(t) === path)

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
