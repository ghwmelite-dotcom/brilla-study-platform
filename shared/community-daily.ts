// Original public exercises only. No question-bank or paid content leaves BrillaPrep.
export const daily = [
  {
    exam: 'BECE',
    topic: 'Percentages',
    question: 'A book costs GH₵80. What is the price after a 15% discount?',
    options: ['GH₵65', 'GH₵68', 'GH₵72'],
    key: 1,
    why: '10% is GH₵8 and 5% is GH₵4. Subtract GH₵12 from GH₵80.',
  },
  {
    exam: 'WASSCE',
    topic: 'Quadratics',
    question: 'Which pair solves x² − 7x + 12 = 0?',
    options: ['3 and 4', '−3 and −4', '2 and 6'],
    key: 0,
    why: 'The factors are (x − 3)(x − 4). Either factor can equal zero.',
  },
  {
    exam: 'BECE',
    topic: 'Science',
    question: 'Which change releases heat into the surroundings?',
    options: ['Melting ice', 'Evaporating water', 'Condensing steam'],
    key: 2,
    why: 'Water vapour releases heat as it turns to liquid. Melting and evaporation absorb heat.',
  },
  {
    exam: 'WASSCE',
    topic: 'Probability',
    question: 'Two fair coins are tossed independently. What is the probability of exactly one head?',
    options: ['¼', '½', '¾'],
    key: 1,
    why: 'HT and TH qualify out of four equally likely outcomes: HH, HT, TH and TT.',
  },
  {
    exam: 'BECE',
    topic: 'English',
    question: 'Choose the correct verb: Each of the players ___ ready.',
    options: ['is', 'are', 'were'],
    key: 0,
    why: 'Each is singular. The phrase of the players does not change the subject.',
  },
  {
    exam: 'WASSCE',
    topic: 'Physics',
    question: 'A 6 Ω resistor carries 2 A. What is the potential difference?',
    options: ['3 V', '8 V', '12 V'],
    key: 2,
    why: 'Use V = IR. Multiply 2 amperes by 6 ohms to get 12 volts.',
  },
  {
    exam: 'BECE',
    topic: 'Ratio',
    question: 'Ama and Kofi share 45 mangoes in the ratio 2:3. How many does Kofi receive?',
    options: ['18', '27', '30'],
    key: 1,
    why: 'Five parts total means nine mangoes per part. Kofi gets three parts, so 3 × 9 = 27.',
  },
];
export function dayIndex(time = Date.now()) {
  return Math.floor(time / 86400000) % daily.length;
}
export function lesson(i: number) {
  const d = daily[i];
  return (
    d.exam +
    ' · ' +
    d.topic +
    '\n' +
    d.question +
    '\n' +
    d.options.map((v, k) => 'ABC'[k] + '. ' + v).join('\n')
  );
}
export function broadcast(time = Date.now()) {
  const i = dayIndex(time);
  return {
    id: 'daily-' + new Date(time).toISOString().slice(0, 10),
    text: lesson(i) + '\nTry it, then check the worked solution.',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: 'Check my answer',
            url: 'https://brillaprep.org/study-minute?q=' + i + '&src=telegram-channel',
          },
        ],
      ],
    },
  };
}
