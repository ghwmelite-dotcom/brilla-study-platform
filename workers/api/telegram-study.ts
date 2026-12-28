import { daily, dayIndex, exerciseIndex, lesson } from '../../shared/community-daily';
// Stateless answers carry the exercise number so delayed replies still work.
export function studyReply(command: string) {
  const answer = /^\/check_(\d+)_([ABC])$/.exec(command);
  const i = answer ? exerciseIndex(answer[1]) : dayIndex();
  if (i === undefined) return null;
  const d = daily[i];
  const app = {
    text: 'Open Study Minute',
    web_app: { url: 'https://brillaprep.org/study-minute?q=' + i + '&src=telegram-bot' },
  };
  if (answer)
    return {
      text: (answer[2] === 'ABC'[d.key] ? 'Correct. ' : 'Take another look. ') + d.why,
      reply_markup: { inline_keyboard: [[app]] },
    };
  if (command === '/quiz')
    return {
      text: lesson(i),
      reply_markup: {
        keyboard: [Array.from('ABC', (v) => ({ text: '/check_' + i + '_' + v }))],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    };
  if (command === '/study')
    return {
      text: 'Your free daily exercise. Use /quiz to answer here.',
      reply_markup: {
        inline_keyboard: [
          [app],
          [{ text: 'Find a subject room', url: 'https://brillaprep.org/community' }],
        ],
      },
    };
  return null;
}
