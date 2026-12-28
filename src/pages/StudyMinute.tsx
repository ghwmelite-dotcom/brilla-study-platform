import { useState } from 'react';
import { daily, dayIndex, exerciseIndex } from '../../shared/community-daily';
export default function StudyMinute() {
  const q = new URLSearchParams(location.search).get('q');
  const [index, set] = useState(exerciseIndex(q) ?? dayIndex());
  const [answer, choose] = useState<number>();
  const item = daily[index];
  return (
    <main className="min-h-screen p-5 bg-neutral-50 text-neutral-900">
      <article className="max-w-lg mx-auto bg-white rounded-xl p-5 border">
        <p className="text-primary font-bold">BrillaPrep · Study Minute</p>
        <p className="my-4">
          Day {index + 1}/{daily.length} · {item.exam} · {item.topic}
        </p>
        <h1 className="font-display text-xl font-semibold mb-5">{item.question}</h1>
        {item.options.map((option, i) => (
          <button
            key={option}
            className="w-full text-left min-h-12 mb-2 border rounded-lg p-3 aria-pressed:border-primary aria-pressed:font-bold"
            aria-pressed={answer === i}
            onClick={() => choose(i)}
          >
            {'ABC'[i]}. {option}
          </button>
        ))}
        <div aria-live="polite">
          {answer !== undefined && (
            <section className="py-4">
              <strong>
                {answer === item.key ? 'Correct' : 'Try again'} · {item.options[item.key]}
              </strong>
              <p>{item.why}</p>
              <button
                className="bg-primary text-white px-4 rounded-lg min-h-12 my-3"
                onClick={() => {
                  choose(undefined);
                  set((index + 1) % daily.length);
                }}
              >
                Next exercise
              </button>
            </section>
          )}
        </div>
        <a className="inline-block py-3 underline" href="/community">
          Study with others on BrillaPrep
        </a>
      </article>
    </main>
  );
}
