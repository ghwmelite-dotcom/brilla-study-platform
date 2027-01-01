import {practicalPages} from './practicals'
import {planAnswers} from './studentTerms'
import {examPath, parentPath, shortUrl, topicFor, topicPath, visibleTopics} from './revisionTopics'
import {guides} from './guides'

export const origin = 'https://brillaprep.org'

export const examLinks = [
  ['/bece-2027', 'BECE 2027'],
  ['/wassce-2027', 'WASSCE 2027'],
  ['/nsmq', 'NSMQ practice'],
  ['/exam-timetable', 'Exam timetable'],
  ['/readiness', 'Free readiness check'],
] as const

// Give each guide a second example that tests the method in a different context.
export const followUps: Record<string, [string, string, string]> = {
  'bece-mathematics': ['A bag costs GH₵60 after a 25% discount. What was its original price?', 'GH₵80. The sale price represents 75% of the original. Divide 60 by 0.75. Check by subtracting a quarter of 80 from 80.', 'Identify the starting amount before multiplying by a percentage.'],
  'bece-english-language': ['“Yaw packed his boots because it had rained all night.” What caused Yaw to pack the boots?', 'The overnight rain. Here “because” introduces a cause. In the first sentence “so” introduces a purpose.', 'Underline the words in the passage that support your answer.'],
  'bece-computing': ['Cells D2 to D6 contain the daily counts 4, 7, 5, 9 and 6. How could you display the highest count in D7?', 'Enter =MAX(D2:D6) in D7. The largest value is 9. It is in D5, the fourth cell of the range. MAX returns the value, while D5 is its address.', 'Read the column and row first. Check which cells the formula includes.'],
  'bece-social-studies': ['The map key uses a triangle for a school and a circle for a clinic. A circle lies directly below a triangle on a north-up map. Where is the clinic relative to the school?', 'South of the school. Use the key to locate the clinic, then start at the school and follow the direction towards the circle. Down the page is south on this map.', 'Use the key to identify landmarks and the north arrow to work out directions.'],
  'bece-integrated-science': ['Two identical wet towels hang indoors. One is folded and the other is spread out. Which dries first under the same conditions?', 'The spread towel. Its larger exposed surface lets more water molecules escape into the air each second.', 'Change one condition at a time when comparing evaporation rates.'],
  'wassce-mathematics': ['Solve x² + x − 12 = 0.', 'The factors are (x + 4)(x − 3). The roots are −4 and 3. Substituting −4 gives 16 − 4 − 12 = 0.', 'The middle coefficient is the sum of the two numbers in the brackets. Check the signs before writing the roots.'],
  'wassce-english-language': ['Choose the verb in “The list of candidates (is / are) ready.”', 'Use “is”. The subject is “list”. Remove “of candidates” temporarily to hear the agreement.', 'Find the head of the subject before choosing the verb.'],
  'wassce-integrated-science': ['Why might sweat cool you less on a humid day?', 'The air already contains more water vapour, so the net rate of evaporation falls. Less heat leaves the skin per second.', 'Connect the change in evaporation rate to the transfer of energy.'],
  'wassce-physics': ['At the same power, how long will the lamp take to transfer 1,200 J?', '50 seconds. The lamp transfers 24 joules every second, so t = E / P = 1,200 / 24.', 'Convert time to seconds when using watts and joules.'],
  'wassce-biology': ['What happens when the same cell is placed in a concentrated salt solution?', 'Water leaves by osmosis. Turgor pressure falls and the cell membrane may pull away from the cell wall.', 'Compare water potentials on the two sides of the membrane before naming the direction of movement.'],
  'wassce-chemistry': ['Balance Al + O₂ → Al₂O₃.', '4Al + 3O₂ → 2Al₂O₃. Six oxygen atoms on each side require three oxygen molecules and two units of aluminium oxide. Now count the four aluminium atoms.', 'Change coefficients only. A different subscript would change the substance.'],
  'wassce-agricultural-science': ['If fixed costs are GH₵250 and there are no other costs, what is the net profit?', 'GH₵350. Subtract the fixed costs from the gross margin of GH₵600.', 'Separate variable costs from fixed costs before calculating the margin.'],
}

export const changesOfState = {
  heading: 'Changes of state in everyday life',
  question: 'Water droplets appear outside a sealed cold bottle. Where did the droplets come from?',
  answer: 'The water comes from the surrounding air. Air beside the bottle cools to its dew point, and water vapour condenses on the surface. The droplets can form even when the bottle is sealed.',
  exercise: 'What change of state makes a wet shirt dry in the breeze?',
  solution: 'Evaporation. Liquid water leaves the fabric as water vapour. Condensation reverses this change, turning water vapour into liquid droplets.',
} as const

export const plantRiddles = [
  ['I am a plant tissue. My mature conducting cells are dead. I move water from roots towards leaves. What am I?', 'Xylem. Its hollow conducting elements form a pathway for water and dissolved minerals. The clue about dead conducting cells rules out phloem sieve tubes.'],
  ['I have living sieve tubes and companion cells. I distribute sugars. What am I?', 'Phloem. Sugars move from a source such as a leaf to a sink such as a growing fruit.'],
] as const

export const speedRound = [
  ['Mathematics', 'Two consecutive odd numbers add up to 56. Find the larger number.', '29. Their average is 28. The two odd numbers lie one unit on either side of it.'],
  ['Physics', 'A wave has frequency 50 Hz and wavelength 4 m. What is its speed?', '200 m/s. Each second, 50 wavelengths pass a point. Multiply 50 by 4 metres.'],
  ['Chemistry', 'An ion has 12 protons and 10 electrons. What is its net charge in elementary charge units?', '+2. Ten negative charges cancel ten of the twelve positive charges.'],
  ['Biology', 'Which plant tissue carries dissolved sugars from a source to a sink?', 'Phloem. Sucrose can move from a mature leaf to a developing fruit. Xylem mainly carries water and mineral ions.'],
] as const

export function visibleGuides(includeAgriculture:boolean){
  return guides.filter(g=>includeAgriculture || g.subject!=='Agricultural Science')
}

export const studyPlans = {
  bece: [
    'Start with a BECE Maths question. Write down the operation you chose and explain why it fits the question.',
    'For English, find the phrase that supports your answer. For Science, name the cause of the change you observe.',
    'Close the worked answer and solve the second example. Try the five-question check in the subject you found hardest.',
  ],
  wassce: [
    'Choose one core subject and one elective from your timetable. Attempt a question in each before opening the worked answers.',
    'Mark the first step where your method went wrong. In Core Maths, check the signs. In Physics, check the units before substituting values.',
    'Try the second example independently. Repeat the missed question tomorrow without looking at your notes.',
  ],
} as const

export const brandSummary = 'Brilla Prep is a study platform for students in Ghana. Practise for BECE and WASSCE with worked examples, or train for the National Science and Maths Quiz (NSMQ) with timed questions.'

export type SearchPage = {
  path:string,title:string,description:string,heading:string,markup?:string,videoLinks?:string[]
  lessons?:{path:string,name:string}[]
  skills?:string[]
}
export function searchPages(includeAgriculture:boolean):SearchPage[]{
  const base = [
    ['/', 'Brilla Prep | BECE, WASSCE & NSMQ Practice in Ghana', 'Prepare for BECE, WASSCE and NSMQ in Ghana with free practice questions, step-by-step answers and short video lessons. Check what to revise first.', 'BECE, WASSCE and NSMQ practice for Ghana'],
    ['/readiness','Free Exam Readiness Test for Ghanaian Students','Choose your exam and subject, answer 10 free questions and see your score and revision topics. No account is needed to start.', 'What should you revise first?'],
    ['/bece-2027','BECE 2027 Ghana | Exam Dates & Practice Questions','Prepare for the BECE in Ghana. Check the exam window, work through Maths, English and Integrated Science examples and try a free quiz.', 'BECE 2027 preparation'],
    ['/wassce-2027','WASSCE 2027 Ghana | Exam Dates & Revision Guides','Plan WASSCE revision in Ghana. Check the latest exam window, practise Core Maths, English and science subjects and review worked solutions.', 'WASSCE 2027 preparation'],
    ['/exam-timetable','BECE & WASSCE 2027 Timetable for Ghana','Check the BECE and WASSCE school exam windows, see which dates are provisional and follow the linked notices for updates on individual papers.', 'Ghana exam timetable'],
    ['/nsmq','NSMQ Practice Questions & Answers in Ghana','Try four NSMQ speed questions, work through waves and ions, and solve two plant transport riddles. Reveal answers and practise for the National Science and Maths Quiz.', 'NSMQ speed round'],
    ['/study-minute','Study Minute | Daily Revision Question','Try a short revision question on Brilla Prep. Test yourself before revealing the answer and build a daily study habit.', 'Study Minute'],
    ['/telegram/','BECE & WASSCE Revision on Telegram','Practise a free daily BECE or WASSCE question in Telegram, check the working and review the answer in Brilla Prep’s Study Minute.', 'Practise with Brilla Prep on Telegram'],
    ['/pricing','Pricing and Student Plans in Ghana','Choose 1–12 months of Brilla Prep student access. Compare prices in Ghana cedis and get a free scientific calculator with 5+ months for pickup in Accra.', 'Brilla Prep pricing'],
    ['/tutors','Find a Tutor in Ghana','Search the Brilla Prep tutor directory by subject and find help with your revision in Ghana.', 'Find a tutor in Ghana'],
  ].map(([path,title,description,heading])=>({path,title:path==='/'?title:title+' | Brilla Prep',description,heading}))
  const revision=visibleGuides(includeAgriculture).map(g=>({
    path:g.path,title:(g.title==='WASSCE Mathematics'?'WASSCE Core Maths':g.title)+' Practice Questions & Answers | Brilla Prep',
    heading:(g.title==='WASSCE Mathematics'?'WASSCE Core Maths':g.title)+' practice questions and answers',
    description:g.slug==='bece-integrated-science'
      ? 'Practise BECE Integrated Science with worked questions about evaporation, condensation and drying. Compare changes of state and try five free questions.'
      : 'Practise '+g.title+' with two worked examples. '+followUps[g.slug][2]
  }))
  const lessons=visibleTopics(includeAgriculture).map(t=>({
    path:topicPath(t), title:t.title+' | Brilla Prep', heading:t.heading, description:t.description,
  }))
  return [...base,...revision,...lessons,...practicalPages]
}

export function pageFor(pathname:string,pages:SearchPage[]){
  const clean=pathname.replace(/\/+$/,'')||'/'
  return pages.find(p=>p.path===(clean==='/exam-countdown'?'/exam-timetable':clean)||p.path===clean+'/')
}

export function structured(page:SearchPage){
  const home=origin+'/'
  const brand={'@type':'EducationalOrganization','@id':home+'#org',name:'Brilla Prep',alternateName:'BrillaPrep',description:brandSummary,areaServed:{'@type':'Country',name:'Ghana'},url:home,logo:origin+'/icons/icon-512x512.png',sameAs:['https://www.youtube.com/@BrillaPrep']}
  const graph:object[]=page.path==='/'?[brand,{'@type':'WebSite','@id':home+'#site',name:'Brilla Prep',alternateName:['BrillaPrep','brillaprep.org'],inLanguage:'en-GH',url:home,publisher:{'@id':home+'#org'}}]:[]
  const crumbs=[['Brilla Prep',home]]
  const topic=topicFor(page.path)
  const url=origin+page.path
  const practical=practicalPages.find(p=>p.path===page.path)
  const entity=practical?url+'#lesson':page.lessons?url+'#lessons':topic||page.videoLinks?.length?url+'#lesson':undefined
  if(page.path==='/pricing'){
    graph.push({'@type':'FAQPage','@id':url+'#questions',isPartOf:{'@id':url+'#page'},
      mainEntity:planAnswers.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))})
  }
  if(practical){
    graph.push({'@type':'LearningResource','@id':entity,url,name:page.heading,description:page.description,
      inLanguage:'en-GH',isAccessibleForFree:true,teaches:practical.skills,learningResourceType:'Worked examples',
      author:{'@id':home+'#org','@type':'EducationalOrganization',name:brand.name,url:home}})
  }else if(page.lessons){
    if(page.path.startsWith('/formulas/')){
      crumbs.push(['Revision Hub',origin+'/revision/'])
      if(page.path!=='/formulas/'){
        crumbs.push(['Formula Bank',origin+'/formulas/'])
        graph.push({'@type':'LearningResource',name:page.heading,url,inLanguage:'en-GH',isAccessibleForFree:true,
          learningResourceType:'Formula sheet',teaches:page.lessons.map(item=>item.name),
          encoding:{'@type':'MediaObject',encodingFormat:'application/pdf',contentUrl:origin+'/sheets/'+page.path.split('/')[2]+'.pdf'}})
      }
    }
    graph.push({'@type':'ItemList','@id':entity,name:page.heading,numberOfItems:page.lessons.length,
      itemListElement:page.lessons.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.name,url:origin+item.path}))})
  }else if(page.videoLinks){
    if(page.videoLinks.length){
      crumbs.push(['Video revision lessons',origin+'/revision/videos/'])
      graph.push({'@type':'LearningResource','@id':origin+page.path+'#lesson',name:page.heading,
        url,description:page.description,teaches:page.skills,inLanguage:'en-GH',isAccessibleForFree:true,learningResourceType:'Worked example',
        isPartOf:{'@id':origin+'/revision/videos/#page'},
        author:{'@type':'EducationalOrganization','@id':home+'#org',name:'Brilla Prep'},
        subjectOf:page.videoLinks.map(url=>({'@type':'CreativeWork',url}))})
    }
  }else if(topic){
    if(topic.exam!=='NSMQ')crumbs.push([topic.exam+' 2027',origin+examPath(topic)])
    crumbs.push([topic.exam==='NSMQ'?'NSMQ speed round':topic.label,origin+parentPath(topic)])
    graph.push({'@type':'LearningResource','@id':origin+page.path+'#lesson',name:page.heading,
      url,description:page.description,teaches:topic.name,inLanguage:'en-GH',isAccessibleForFree:true,
      learningResourceType:'Worked example',isPartOf:{'@id':home+'#site'},author:{'@id':home+'#org',name:'Brilla Prep','@type':'Organization'},
      ...(topic.video ? {subjectOf:{'@type':'CreativeWork',url:shortUrl(topic),name:topic.prompt}} : {})})
  }else if(page.path.startsWith('/revision/')){
    const exam=page.path.startsWith('/revision/bece-')?'BECE':'WASSCE'
    crumbs.push([exam+' 2027',origin+'/'+exam.toLowerCase()+'-2027'])
  }
  if(page.path!=='/')crumbs.push([page.heading,origin+page.path])
  if(crumbs.length>1)graph.push({'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))})
  graph.push({'@type':'WebPage','@id':url+'#page',name:page.title,description:page.description,url,inLanguage:'en-GH',
    isPartOf:{'@id':home+'#site'},publisher:{'@id':home+'#org','@type':'EducationalOrganization',name:brand.name,url:home},
    mainEntity:entity?{'@id':entity}:page.path==='/'?{'@id':home+'#org'}:undefined})
  return {'@context':'https://schema.org','@graph':graph}
}
