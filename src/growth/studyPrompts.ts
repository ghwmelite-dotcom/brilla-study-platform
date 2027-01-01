// Prompts use the learner's own notes where the free readiness bank has no matching quiz.
const languages = 'Choose a short passage. Summarise it aloud and use five new words in original sentences.'
const basic = new Map([
 ['French',languages],['Ghanaian Language',languages],
 ['Religious and Moral Education','Compare two ways a community can resolve conflict. Give an example of each.'],
 ['Creative Arts and Design','Sketch two versions of a school poster. Explain which uses contrast more clearly.'],
 ['Career Technology','Draw the steps for making a useful household item. Label tools and safety precautions.'],
])
const senior = new Map([
 ['Economics','Draw a demand curve. Show the difference between a price change and a change in income.'],
 ['Government','Explain how two arms of government can check each other. Give a Ghanaian example.'],
 ['Geography','Sketch a labelled river course. Explain how erosion and deposition change its shape.'],
 ['History','Build a timeline of five events. Explain how the first influenced the last.'],
 ['Literature in English','Choose one character. Use two moments from your set text to explain a change in motivation.'],
 ['Financial Accounting','Record a cash sale and a credit purchase in the ledger. Check that the debits and credits balance.'],
 ['Cost Accounting','List the direct materials, labour and overheads of a small bakery. Work out a cost per loaf.'],
 ['Business Management','Choose a local business. Compare two ways it could finance an expansion.'],
 ['Elective Mathematics','Solve a quadratic by completing the square. Verify each root by substitution.'],
 ['Christian Religious Studies','Retell a parable. Identify its central lesson and apply it to a present-day situation.'],
 ['ICT','Design a spreadsheet for a class budget. Write the formulas for total spending and balance.'],
 ['Technical Drawing','Sketch the front, side and plan views of a familiar object. Check the alignment.'],
 ['Foods and Nutrition','Plan a balanced meal using local ingredients. Explain what each food contributes.'],
 ['French',languages],['Twi (Asante)',languages],
])
const topics=(exam:string)=>exam==='BECE'?basic:exam==='WASSCE'?senior:new Map<string,string>()
export const selfStudy=(exam:string)=>Array.from(topics(exam).keys())
export function studyPrompt(exam:string,subject:string,attempt:number){
 const prompts=[topics(exam).get(subject)||'List three ideas from memory. Check them against your notes.',
 'Answer a past question without your notes. Mark it and rewrite the weakest part.',
 'Teach the topic aloud. Write down anything you could not explain and check it in your notes.',
 'Create five flashcards for this topic. Shuffle them and answer from memory.',
 'Compare two related ideas. Give an example of each and explain the difference.',
 'Write a short exam question. Draft an answer and a marking guide.',
 'Repeat the hardest task of the week and compare your answers.']
 return prompts[attempt%prompts.length]
}
