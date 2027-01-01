import * as React from 'react'

const practice = [
  {
    id: 'waves', title: 'Waves and wavelength',
    question: 'A wave travels at 240 metres per second and completes 60 cycles per second. How far apart are adjacent crests?',
    solution: 'Adjacent crests are one wavelength apart. Use speed = frequency × wavelength. At 60 Hz the wavelength is 240 ÷ 60 = 4 m.',
    tip: 'A crest and the next trough of a sinusoidal wave are only half a wavelength apart.',
    check: 'The speed stays at 240 m/s and the frequency doubles. What is the new wavelength?',
    answer: '2 m. The frequency is now 120 Hz. Divide 240 by 120. At fixed speed, doubling frequency halves the wavelength.',
  },
  {
    id: 'ions', title: 'Ions and proton counts',
    question: 'A monatomic ion has ten electrons and a charge of +3 in elementary charge units. How many protons does it have?',
    solution: '13 protons. Charge in elementary units equals protons minus electrons. Solve p − 10 = 3 to get p = 13. A single nucleus with 13 protons belongs to aluminium, so this ion is Al³⁺.',
    tip: 'Check the sign. A positive ion has more protons than electrons.',
    check: 'An ion with 18 electrons has a charge of −2. How many protons does it have?',
    answer: '16 protons. Solve p − 18 = −2. Check the result by subtracting 18 electrons from 16 protons to get −2.',
  },
] as const

// Share the same questions and native answer controls with the static page.
export function ScienceFollowUps(): React.ReactElement {
  return <section id="science-follow-ups" className="rounded-2xl border border-emerald-200 bg-white p-6 text-slate-900">
    <h2 className="text-2xl font-bold">Waves and ions</h2>
    <p className="mt-2">Try these after the speed round. Work backwards from a wave’s speed or an ion’s charge.</p>
    {practice.map(item => <section id={item.id} key={item.id} className="mt-5 border-t border-emerald-200 pt-4">
      <h3 className="text-xl font-bold text-emerald-800">{item.title}</h3>
      <p className="mt-3">{item.question}</p>
      <details>
        <summary className="cursor-pointer py-3 font-bold text-emerald-800">Show the working</summary>
        <p>{item.solution}</p>
        <p className="my-3 border-l-4 border-amber-400 pl-3">{item.tip}</p>
      </details>
      <p className="mt-2"><strong>Try it yourself. </strong>{item.check}</p>
      <details>
        <summary className="cursor-pointer py-3 font-bold text-emerald-800">Check your answer</summary>
        <p>{item.answer}</p>
      </details>
    </section>)}
  </section>
}
