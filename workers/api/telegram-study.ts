import { daily, dayIndex, exerciseIndex, lesson, studyHeading, studyText } from '../../shared/community-daily';

export const studyMenu = {
  type: 'web_app',
  text: 'Study Minute',
  web_app: { url: 'https://brillaprep.org/study-minute?src=telegram-menu' },
};

// Preserve replies from the original keyboards as well as readable dated buttons.
export function studyReply(command: string, today = dayIndex()) {
  const old = /^\/check_(\d+)_([ABC])$/.exec(command);
  const choice = /^([ABC]) · Day ([1-9]\d?)$/.exec(command);
  const answer = old?.[2] ?? choice?.[1];
  const i = old ? exerciseIndex(old[1]) : choice ? exerciseIndex(String(Number(choice[2]) - 1)) : today;
  if (i === undefined) return null;
  const d = daily[i];
  const app = {
    text: 'Open Study Minute',
    style: 'primary',
    web_app: { url: 'https://brillaprep.org/study-minute?q=' + i + '&src=telegram-bot' },
  };
  if (answer) {
    const key = 'ABC'[d.key];
    const result = answer === key ? 'Correct. Well done!' : `You chose ${answer}. Let’s work it out.`;
    return {
      parse_mode: 'HTML',
      text: `<b>${result}</b>\n\n${studyHeading(i)}\n\n<b>Answer ${key} · ${studyText(d.options[d.key])}</b>\n${studyText(d.why)}`,
      reply_markup: { inline_keyboard: [[{ ...app, style: 'success', text: 'Review this question' }], [{text:'Discuss this topic',url:'https://brillaprep.org/community?minute='+i}]] },
    };
  }
  if (command === '/quiz')
    return {
      parse_mode: 'HTML',
      text: lesson(i) + '\n\n<i>Choose A, B or C below.</i>',
      reply_markup: {
        keyboard: [Array.from('ABC', v => ({ text: v + ' · Day ' + (i + 1), style: 'primary' }))],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    };
  if (command === '/study')
    return {
      parse_mode: 'HTML',
      text: studyHeading(i) + '\n\nTap below for today’s question or send /quiz to answer here.',
      reply_markup: {
        inline_keyboard: [
          [app],
          [{ text: 'Find a subject room', url: 'https://brillaprep.org/community' }],
        ],
      },
    };
  return null;
}
