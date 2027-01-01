import type { Topic } from '../../shared/revisionTopics'

export interface Check {
  question: string
  options: [string, string, string]
  correct: number
  reason: string
}

interface Lesson {
  board?: [string, string, string, string]
  reading: [string, string]
  intro: string
  method: string
  steps: [string, string][]
  trap: string
  checks: Check[]
  extension: [string, string]
}

export const lessons: Record<Topic['id'], Lesson> = {
  enzymes: {
    reading: ["NSMQ speed round","/nsmq"],
    board: ["Heat and enzyme activity","The protein changes shape","The active site can change","Less substrate binds"],
    intro: "Imagine two samples of the same enzyme at room temperature. One has just cooled after strong heating. Their temperatures match, yet their reaction rates may differ.",
    method: "Connect the shape to the reaction",
    steps: [
      ["Locate the active site","The substrate binds at a region of the folded enzyme called the active site. Its shape and chemical properties help the reaction take place."],
      ["Explain what heat can do","Strong heating can disrupt interactions that hold the enzyme in its folded shape. This loss of structure is called denaturation."],
      ["Account for the slower rate","If the change persists after cooling, fewer enzyme molecules have working active sites. Fewer substrate molecules can react each second."],
    ],
    trap: "A decrease caused by low temperature alone is usually reversible. A permanent change in shape is different.",
    checks: [
      {question: "Does adding more substrate necessarily restore the activity of a fully denatured enzyme?", options: ["Yes, every time","No","Only at twice the concentration"], correct: 1, reason: "Adding substrate alone cannot rebuild an active site that has lost its functional shape."},
      {question: "Where does a substrate bind on an enzyme?", options: ["At the active site","At a ribosome","At the cell wall"], correct: 0, reason: "The active site is the region that binds the substrate and helps catalyse the reaction."},
      {question: "An enzyme slows in an ice bath but regains its original rate on warming. What best explains this?", options: ["The enzyme was used up","The active site was permanently destroyed","Cooling reduced molecular motion"], correct: 2, reason: "At lower temperatures, enzyme and substrate molecules move more slowly and tend to collide less often."},
    ],
    extension: ["Does strong heating always stop all activity?","No. Enzymes differ in heat tolerance. The temperature reached and the time spent there both matter."],
  },
  moles: {
    reading: ["WASSCE Chemistry practice","/revision/wassce-chemistry/"],
    board: ["Carbon dioxide · CO₂","M = 12 + 2 × 16","M = 44 g/mol","11 ÷ 44 = 0.25 mol"],
    intro: "A sample’s mass tells you how many moles it contains once you know the mass of one mole. Read the chemical formula before you reach for the calculator.",
    method: "Turn grams into moles",
    steps: [
      ["Read CO₂","Each molecule has one carbon atom and two oxygen atoms. The two oxygen atoms contribute 2 × 16 = 32 to the relative molecular mass."],
      ["Find the molar mass","Add 12 + 32 to get 44. One mole of carbon dioxide has a mass of 44 g using the given values."],
      ["Divide by the mass per mole","Amount in moles = mass ÷ molar mass. Divide 11 g by 44 g/mol to get 0.25 mol. Eleven grams is one quarter of 44 g."],
    ],
    trap: "Using only one oxygen gives 28 g/mol. The subscript two applies to oxygen.",
    checks: [
      {question: "What mass corresponds to 0.75 mol of carbon dioxide?", options: ["11 g","44 g","33 g"], correct: 2, reason: "Multiply 0.75 mol by 44 g/mol. The mole units cancel and the result is in grams."},
      {question: "How many moles are in 36 g of water, H₂O? Use H = 1 and O = 16.", options: ["1 mol","2 mol","3 mol"], correct: 1, reason: "The molar mass is 2 × 1 + 16 = 18 g/mol. Divide 36 by 18."},
      {question: "What is the molar mass of CaCO₃? Use Ca = 40, C = 12 and O = 16.", options: ["100 g/mol","68 g/mol","84 g/mol"], correct: 0, reason: "Add 40 + 12 + 3 × 16. The three oxygen atoms contribute 48."},
    ],
    extension: ["When should you multiply instead?","If you have the amount in moles and want the mass, multiply by the molar mass. The check for the original calculation is 0.25 mol × 44 g/mol = 11 g."],
  },
  remainders: {
    reading: ["Difference of squares","/revision/nsmq-mathematics/difference-of-squares/"],
    board: ["Divide by 5","7² + 8² = 113","113 = 5 × 22 + 3","Remainder = 3"],
    intro: "A remainder tells you how much is left after making whole groups. In a speed round, you can work with small remainders instead of adding large squares.",
    method: "Check the sum two ways",
    steps: [
      ["Square before adding","Calculate 7² = 49 and 8² = 64. Their sum is 113."],
      ["Find the nearest multiple below","There are 22 complete groups of 5 in 113. Subtract 22 × 5 = 110 to leave a remainder of 3."],
      ["Try the shortcut","Both 49 and 64 leave 4 on division by 5. Add 4 + 4 to get 8, then remove one more group of 5. The result is again 3."],
    ],
    trap: "The separate remainders are 4 and 4. Their sum, 8, must be reduced again because a remainder must be less than five.",
    checks: [
      {question: "What is the remainder when (12² + 6²) is divided by 5?", options: ["0","1","4"], correct: 0, reason: "12² + 6² = 144 + 36 = 180, which is exactly 36 groups of 5."},
      {question: "What is the remainder when (9² + 2²) is divided by 4?", options: ["0","2","1"], correct: 2, reason: "81 leaves 1 and 4 leaves 0. Their sum leaves 1."},
      {question: "Which is the remainder when 59 is divided by 6?", options: ["6","5","9"], correct: 1, reason: "Nine groups of 6 make 54. The remaining 5 is less than 6."},
    ],
    extension: ["Why can you add the small remainders?","Removing a whole multiple of the divisor from either number changes only the number of complete groups. The final leftover stays the same."],
  },
  spreadsheets: {
    reading: ["BECE Computing practice","/revision/bece-computing/"],
    board: ["B2 to B5 · 8, 10, 7, 5","=SUM(B2:B5)","8 + 10 + 7 + 5","Total = 30"],
    intro: "The class monitor records four daily totals in column B. One small change to the formula can leave out the two middle days.",
    method: "Read the range before calculating",
    steps: [
      ["Locate the endpoints","B2 means column B, row 2. B5 is in the same column at row 5. The range B2:B5 includes B2, B3, B4 and B5."],
      ["Enter the formula","In an empty cell such as B6, type =SUM(B2:B5). The colon tells the spreadsheet to use the entire range, including both ends."],
      ["Check the result","Add the four numbers by hand. The first pair gives 18 and the second gives 12. Together they make 30."],
    ],
    trap: "Writing =SUM(B2,B5) adds only the two endpoints in a spreadsheet that uses commas to separate arguments.",
    checks: [
      {question: "Which formula gives the mean of the four values in B2 to B5?", options: ["=SUM(B2:B5)","=AVERAGE(B2:B5)","=MAX(B2:B5)"], correct: 1, reason: "The four numbers total 30. Their arithmetic mean is 30 ÷ 4 = 7.5."},
      {question: "Which formula adds only the three cells from C3 through C5?", options: ["=SUM(C3:C5)","=SUM(C3:C6)","=AVERAGE(C3:C5)"], correct: 0, reason: "C3:C5 contains exactly C3, C4 and C5. SUM adds the values."},
      {question: "If B4 changes from 7 to 9 and the other numbers stay the same, what does =SUM(B2:B5) return?", options: ["30","39","32"], correct: 2, reason: "The total increases by 9 − 7 = 2. The new total is 30 + 2."},
    ],
    extension: ["Why put the total outside B2:B5?","A formula inside the range it sums would refer to its own cell. Putting the total in B6 avoids that circular reference."],
  },
  resistance: {
    reading: ["WASSCE Physics practice","/revision/wassce-physics/"],
    board: ["Parallel branches","1/R = 1/6 + 1/3","1/R = 1/2","R = 2 Ω"],
    intro: "A parallel connection gives current more than one path. For positive resistances, the combined resistance is lower than the smallest branch resistance.",
    method: "Add the reciprocals and invert",
    steps: [
      ["Set up the equation","For two resistors in parallel, 1/R = 1/R₁ + 1/R₂. Using ohms throughout, substitute 6 and 3."],
      ["Choose a common denominator","1/6 + 1/3 = 1/6 + 2/6 = 3/6 = 1/2. This gives the reciprocal of R."],
      ["Take the reciprocal","If 1/R = 1/2, then R = 2 Ω. It is below 3 Ω, as expected."],
    ],
    trap: "Adding the resistances directly gives the series result. The equivalent parallel resistance must be smaller than 3 ohms.",
    checks: [
      {question: "Two identical 8 Ω resistors are connected in parallel. Find the equivalent resistance.", options: ["16 Ω","8 Ω","4 Ω"], correct: 2, reason: "1/8 + 1/8 = 1/4. The equivalent resistance is 4 Ω."},
      {question: "What is the equivalent resistance of a 4 Ω resistor and a 12 Ω resistor in parallel?", options: ["3 Ω","8 Ω","16 Ω"], correct: 0, reason: "1/4 + 1/12 = 4/12 = 1/3. Invert to get 3 Ω."},
      {question: "What if the original 6 Ω and 3 Ω resistors are connected in series?", options: ["2 Ω","9 Ω","18 Ω"], correct: 1, reason: "In series the same current passes through both. Add 6 Ω and 3 Ω."},
    ],
    extension: ["Is there a shortcut for two parallel resistors?","Yes. Divide their product by their sum. For this pair, (6 × 3) ÷ (6 + 3) = 18 ÷ 9 = 2 Ω."],
  },
  energy: {
    reading: ["Average speed","/revision/nsmq-physics/average-speed/"],
    board: ["From height to motion","Energy gained = mgh","2 × 10 × 5","100 J"],
    intro: "As the ball falls, gravitational potential energy decreases. When air resistance is negligible, the same amount of energy appears as kinetic energy.",
    method: "Use conservation of mechanical energy",
    steps: [
      ["Identify the vertical drop","Here the mass m is 2 kg, gravitational field strength g is 10 N/kg and the drop h is 5 m."],
      ["Calculate the energy lost","The gravitational potential energy lost is mgh = 2 × 10 × 5 = 100 J."],
      ["Match the gain to the loss","With no air resistance, the ball gains 100 J of kinetic energy. Since it started from rest, its final kinetic energy is also 100 J."],
    ],
    trap: "Energy is measured in joules. A result in newtons describes a force.",
    checks: [
      {question: "How much kinetic energy does the same ball gain after falling just 2 m under the same conditions?", options: ["40 J","20 J","100 J"], correct: 0, reason: "Multiply 2 × 10 × 2. At constant mass and g, the energy gain is proportional to the vertical drop."},
      {question: "A 3 kg stone falls 4 m. Ignore air resistance and take g = 10 m/s². How much kinetic energy does it gain?", options: ["12 J","30 J","120 J"], correct: 2, reason: "The lost gravitational potential energy is 3 × 10 × 4 = 120 J."},
      {question: "At g = 10 m/s², a 2 kg object gains 60 J of kinetic energy in free fall. How far did it fall?", options: ["6 m","3 m","12 m"], correct: 1, reason: "Divide 60 J by the weight of 20 N. The drop is 3 m."},
    ],
    extension: ["What changes if there is air resistance?","Some energy is transferred to the air and the falling object as thermal energy. The gain in kinetic energy is smaller than the loss of gravitational potential energy."],
  },
  scale: {
    reading: ["BECE Social Studies practice","/revision/bece-social-studies/"],
    board: ["Map and ground","1 cm represents 2 km","3.5 × 2 = 7","3.5 cm represents 7 km"],
    intro: "The map scale links a short distance on paper to the distance it represents on the ground. Decide which distance you need before choosing whether to multiply or divide.",
    method: "Match each centimetre to its ground distance",
    steps: [
      ["Read the scale","One map centimetre represents 2 km on the ground. A 3 cm line therefore represents 6 km."],
      ["Include the half centimetre","Half a centimetre represents half of 2 km, which is 1 km. The full distance is 6 km + 1 km = 7 km."],
      ["Check the units","3.5 cm × 2 km per cm = 7 km. Dividing 7 km by 2 km per cm takes you back to 3.5 cm."],
    ],
    trap: "A straight-line map measurement cannot tell you the length of a winding road.",
    checks: [
      {question: "At the same scale, how far apart on the map are two places separated by 11 km in a straight line?", options: ["22 cm","5.5 cm","11 cm"], correct: 1, reason: "Divide the ground distance by the number of kilometres represented by 1 cm. Here 11 ÷ 2 = 5.5."},
      {question: "On another map, 1 cm represents 5 km. A river crossing is 4 cm from a school in a straight line. What distance does this represent?", options: ["20 km","9 km","1.25 km"], correct: 0, reason: "Each of the four centimetres represents 5 km. Multiply 4 by 5."},
      {question: "Which ratio represents a scale of 1 cm to 2 km?", options: ["1 to 2,000","1 to 20,000","1 to 200,000"], correct: 2, reason: "Use the same unit on both sides. Two kilometres equal 2,000 m or 200,000 cm."},
    ],
    extension: ["How could you estimate the length of a winding road?","Lay a thread along the route, straighten it and measure its length against a ruler. Convert that map length using the scale."],
  },
  drainage: {
    reading: ["WASSCE Agricultural Science practice","/revision/wassce-agricultural-science/"],
    board: ["After heavy rain","Water fills soil pores","Roots receive less oxygen","Water uptake can fall"],
    intro: "A crop can wilt in wet soil when its roots cannot take up water as quickly as the leaves lose it. Look at what prolonged saturation does to the air spaces around roots.",
    method: "Trace the effect from soil to leaf",
    steps: [
      ["Water fills the pores","After heavy rain, poorly drained soil can remain saturated. Water occupies spaces that usually hold air. Oxygen diffuses much more slowly through water than through air."],
      ["Root respiration slows","The roots of a sensitive crop may receive too little oxygen for normal aerobic respiration. Less energy is available for processes such as active mineral uptake, and water uptake can also decline."],
      ["Leaves lose firmness","If water leaves the plant faster than roots replace it, leaf cells lose turgor. The crop may wilt even while its roots are surrounded by water."],
    ],
    trap: "Wilting can reflect impaired root function. Adding more water to saturated soil can make the problem worse.",
    checks: [
      {question: "Why might raised beds help a crop that dislikes saturated soil?", options: ["They stop all water loss","They replace root respiration","They improve root aeration"], correct: 2, reason: "Raising the root zone can help excess water drain away and allow air back into soil pores."},
      {question: "Which observation most strongly suggests poor drainage after a storm?", options: ["Water stands in the root zone for days","Dew forms before sunrise","Leaves turn towards the light"], correct: 0, reason: "Persistent standing water indicates that excess water is leaving the soil slowly."},
      {question: "Which process in roots is directly restricted by a shortage of oxygen?", options: ["Transpiration from leaves","Aerobic respiration","Pollination"], correct: 1, reason: "Root cells use oxygen for aerobic respiration. A shortage limits the energy they can release by this process."},
    ],
    extension: ["Would every crop respond in the same way?","No. Some crops, including lowland rice, tolerate flooded conditions better than many upland crops. The crop and the duration of flooding both matter."],
  },
  acids: {
    reading: ["Isotopes and mass number","/revision/nsmq-chemistry/isotopes-and-mass-number/"],
    board: ["pH 3 compared with pH 5","5 − 3 = 2","10² = 100","About 100 to 1"],
    intro: "A difference of one pH unit represents a tenfold change in hydrogen ion activity. For dilute solutions, use this as an approximation for the concentration ratio.",
    method: "Write the solutions in the requested order",
    steps: [
      ["Identify the more acidic solution","The lower pH is 3. That solution has the higher hydrogen ion concentration, so the first number in the requested ratio should be larger."],
      ["Count the pH steps","Going from pH 5 to pH 3 means two one-unit drops. Each step multiplies the approximate concentration by 10."],
      ["State the ratio","10 × 10 = 100. The hydrogen ion concentration at pH 3 compared with that at pH 5 is approximately 100 to 1."],
    ],
    trap: "The scale is logarithmic. Subtracting the pH values gives the exponent, not the concentration ratio.",
    checks: [
      {question: "For dilute solutions, what is the approximate hydrogen ion concentration ratio at pH 4 compared with pH 7?", options: ["1,000 to 1","3 to 1","1 to 1,000"], correct: 0, reason: "The gap is 7 − 4 = 3. The lower pH comes first, so the ratio is approximately 10³ to 1."},
      {question: "For dilute solutions, what is the approximate hydrogen ion concentration ratio at pH 6 compared with pH 4?", options: ["100 to 1","1 to 100","2 to 1"], correct: 1, reason: "The higher pH comes first. Its hydrogen ion concentration is about one hundredth of the other concentration."},
      {question: "A dilute solution changes from pH 5 to pH 4. Approximately what happens to its hydrogen ion concentration?", options: ["It halves","It doubles","It increases tenfold"], correct: 2, reason: "A drop of one pH unit corresponds to about ten times the concentration."},
    ],
    extension: ["How can I check the direction quickly?","Write the lower pH beside the larger concentration. Reversing the order of the two solutions reverses the ratio. For example, pH 5 compared with pH 3 gives about 1 to 100."],
  },
  probability: {
    reading: ["Arithmetic sequences","/revision/wassce-mathematics/arithmetic-sequences/"],
    board: ["Two blue beads in a row","First draw  ·  2/5","After blue  ·  1/4","2/5 × 1/4 = 1/10"],
    intro: "After the first draw, count what is still in the bag. If the first bead is blue, the bag has fewer beads and fewer chances to draw blue again.",
    method: "Follow the two blue draws",
    steps: [
      ["Count the starting beads","There are five beads in all and two are blue. The probability of drawing blue first is 2/5."],
      ["Update the bag","Suppose the first bead was blue. Set it aside. The bag now contains one blue and three red beads. The chance of blue on the next draw is 1/4."],
      ["Multiply along this path","Both events must occur. Multiply the chance of blue first by the chance of blue given a blue first draw. This gives 2/5 × 1/4 = 2/20 = 1/10."],
    ],
    trap: "Keeping five as the second denominator would assume the first bead was put back.",
    checks: [
      {question: "Start again with the original five beads. Draw two at random without replacement. What is the probability that both are red?", options: ["9/25","3/10","3/5"], correct: 1, reason: "There are three red beads at first. After one red is drawn, two of the four left are red. Multiply 3/5 by 2/4."},
      {question: "What if you replace the first bead and mix the original bag before the second random draw? Find the probability of two blue beads.", options: ["4/25","1/10","2/5"], correct: 0, reason: "Replacing the bead restores the original counts. Multiply 2/5 by 2/5."},
      {question: "A bag contains four green beads and two yellow ones. Two are drawn at random without replacement. What is the chance of yellow first and green second?", options: ["2/9","8/15","4/15"], correct: 2, reason: "The first probability is 2/6. All four greens remain among five beads, so multiply 2/6 by 4/5."},
    ],
    extension: ["What is the probability of one bead of each colour in the original problem?","Either red then blue or blue then red works. Add 3/5 × 2/4 and 2/5 × 3/4 to get 3/5. As a check, 3/5 + 3/10 + 1/10 = 1."],
  },
  isotopes: {
    reading: ["Chemical bonding in water","/revision/nsmq-chemistry/chemical-bonding-in-water/"],
    board: ["Count the nucleus","Carbon-12  ·  6p + 6n","Carbon-14  ·  6p + 8n","Same element"],
    intro: "Count protons to identify an element. Add neutrons to find the mass number. Electrons matter when you work out the charge.",
    method: "Test the claim with two carbon atoms",
    steps: [
      ["Fix the atomic number","Every carbon nucleus contains six protons. In a neutral carbon atom, six electrons balance the positive charge."],
      ["Vary the neutrons","Carbon-12 has 12 − 6 = 6 neutrons. Carbon-14 has 14 − 6 = 8 neutrons. Their nuclei have different mass numbers."],
      ["Give the verdict","False. These atoms are isotopes of carbon. Both can be neutral even though one has two more neutrons."],
    ],
    trap: "Neutrality fixes the relationship between electrons and protons. It does not fix the number of neutrons.",
    checks: [
      {question: "True or false? Carbon-12 and carbon-14 have equal numbers of protons.", options: ["True","False","Only if both are neutral"], correct: 0, reason: "The atomic number of carbon is 6. Gaining or losing electrons leaves the proton count unchanged."},
      {question: "A neutral atom has 8 protons and 10 neutrons. What is its mass number?", options: ["8","10","18"], correct: 2, reason: "Add the particles in the nucleus. The eight electrons do not enter this calculation."},
      {question: "Which pair of nuclei represents isotopes? Here p means protons and n means neutrons.", options: ["6p 6n and 7p 6n","6p 6n and 6p 7n","6p 7n and 7p 6n"], correct: 1, reason: "Only this pair has the same proton count and different neutron counts."},
    ],
    extension: ["Does removing one electron change the mass number?","No. A neutral atom becomes a positive ion, but its proton and neutron counts stay the same."],
  },
  agreement: {
    reading: ["Adverbs of manner","/revision/bece-english-language/adverbs-of-manner/"],
    board: ["Find the head noun","One basket of oranges","The basket is …","Two boxes are …"],
    intro: "A phrase beginning with “of” can put a plural noun right before the verb. Find the noun that controls the whole subject before you choose the verb.",
    method: "Find the head noun",
    steps: [
      ["Identify the complete subject","What is on the table? The whole subject is “the basket of oranges”."],
      ["Find its head","The sentence describes one basket. “Of oranges” tells us what it contains. The head noun “basket” is singular."],
      ["Read the complete sentence","The basket of oranges is on the table. Cover “of oranges” to check that “the basket is” still sounds right."],
    ],
    trap: "The nearest noun can be misleading. Temporarily remove the describing phrase and read the sentence again.",
    checks: [
      {question: "Choose the correct present-tense verb. The boxes of chalk ___ in the cupboard.", options: ["is","was","are"], correct: 2, reason: "The full sentence is “The boxes of chalk are in the cupboard.” The plural head noun “boxes” controls the verb."},
      {question: "Choose the present-tense verb. A bunch of keys ___ missing.", options: ["is","are","were"], correct: 0, reason: "“A bunch” names one group. The word “keys” tells us what is in it."},
      {question: "Choose the present-tense verb. The pages of this book ___ loose.", options: ["is","are","was"], correct: 1, reason: "The head noun “pages” is plural. The singular noun “book” is inside the describing phrase."},
    ],
    extension: ["What happens if the head noun changes?","Compare “The bag of books is heavy” with “The bags of books are heavy”. The contents stay the same while the head changes from singular to plural."],
  },
  sequences: {
    reading: ["Probability without replacement","/revision/wassce-mathematics/probability-without-replacement/"],
    board: ["Four equal jumps","11 → 15 → 19 → 23 → 27","Common difference = 4","First term = 3"],
    intro: "An arithmetic sequence changes by the same amount at every step. Two known terms tell you the total change and the number of steps.",
    method: "Count gaps before you divide",
    steps: [
      ["Find the gaps","From term 3 to term 7 there are 7 − 3 = 4 steps. The value rises by 27 − 11 = 16."],
      ["Find the common difference","Share the increase equally across four steps. The common difference is 16 ÷ 4 = 4."],
      ["Go back to term one","Subtract 4 twice from 11. Term 2 is 7 and term 1 is 3. Check by counting forward from 3 to 7, 11, 15, 19, 23 and 27."],
    ],
    trap: "Count the intervals between terms. Counting both endpoints gives one extra jump.",
    checks: [
      {question: "In a different arithmetic sequence, the second term is 9 and the fifth term is 24. Find the eighth term.", options: ["34","39","44"], correct: 1, reason: "The common difference is (24 − 9) ÷ (5 − 2) = 5. Three more steps give 24 + 3 × 5 = 39."},
      {question: "The first term is 20 and the common difference is −3. What is the sixth term?", options: ["2","8","5"], correct: 2, reason: "Five steps separate the first term and the sixth. Calculate 20 + 5 × (−3)."},
      {question: "The fourth term is 14 and the tenth term is 32. What is the common difference?", options: ["3","6","18"], correct: 0, reason: "The increase of 18 spans six steps. Divide 18 by 6."},
    ],
    extension: ["How can you check the answer with the nth-term rule?","Use aₙ = a₁ + (n − 1)d. Substituting a₁ = 3 and d = 4 gives a₃ = 11 and a₇ = 27, exactly as stated."],
  },
  adverbs: {
    reading: ["Subject–verb agreement","/revision/bece-english-language/subject-verb-agreement/"],
    board: ["Ask about the verb","Kwesi spoke softly yesterday.","When? Yesterday.","How? Softly."],
    intro: "An adverb of manner tells you how someone performs an action. Ask a question about the verb to distinguish manner from time or place.",
    method: "Ask how the action happened",
    steps: [
      ["Locate the verb","What did Akosua do? She folded the cloth. The verb is “folded”."],
      ["Ask about manner","How did she fold it? She folded it carefully. The word “carefully” describes the way she carried out the action."],
      ["Test the meaning","Replace “carefully” with “quickly”. The action is still folding, but we learn something different about how she folded."],
    ],
    trap: "Folded names the action. A word that describes the action has a different job from the verb.",
    checks: [
      {question: "In “Kwesi spoke softly yesterday”, which word tells us how Kwesi spoke?", options: ["softly","yesterday","spoke"], correct: 0, reason: "“Softly” describes the manner of speaking. “Yesterday” tells us when Kwesi spoke."},
      {question: "Which word tells us how in “Ama answered politely after lunch”?", options: ["answered","politely","after"], correct: 1, reason: "“Politely” describes the way Ama answered. “After lunch” gives the time."},
      {question: "Which word is the adverb of manner in “The athletes ran fast”?", options: ["athletes","ran","fast"], correct: 2, reason: "“Fast” describes how the athletes ran. An adverb of manner can occur without the ending “-ly”."},
    ],
    extension: ["How do you tell “careful” and “carefully” apart?","In “a careful pupil”, the adjective describes a person. In “the pupil wrote carefully”, the adverb describes the writing."],
  },
  concord: {
    reading: ["Simile or metaphor","/revision/wassce-english-language/simile-and-metaphor/"],
    board: ["Find what controls the verb","Each of the runners has …","Every seat was …","The runners each have …"],
    intro: "Compare “Each of the runners has” with “The runners each have”. The same people are involved, but the grammatical subject changes.",
    method: "Check the position of “each”",
    steps: [
      ["Find the subject","In “Each of the runners”, the word “each” picks out one runner at a time. The phrase “of the runners” identifies the group."],
      ["Choose the auxiliary","In formal written English, “each” as the subject takes a singular verb. Use “has” before the past participle “collected”."],
      ["Read it back","Each of the runners has collected a number. Check the agreement by replacing the subject with “each runner”."],
    ],
    trap: "The plural word runners belongs to the phrase beginning with of. It does not control the verb here.",
    checks: [
      {question: "Choose the past-tense verb. Every seat in the stands ___ occupied.", options: ["were","are","was"], correct: 2, reason: "“Every seat” takes a singular verb. The complete sentence is “Every seat in the stands was occupied.”"},
      {question: "Choose the correct present perfect form. The runners each ___ a number.", options: ["have collected","has collected","collects"], correct: 0, reason: "Here the plural noun “runners” controls the verb. “Each” comes after the subject."},
      {question: "Complete the sentence in the present tense. Each of the two teams ___ a captain.", options: ["have","has","having"], correct: 1, reason: "The word “each” is the subject. “Teams” belongs to the phrase introduced by “of”."},
    ],
    extension: ["Can “every” come directly before a plural count noun here?","Write “Every runner has a number” or “All runners have a number”. To refer to the members separately, you can also write “Every one of the runners has a number”."],
  },
  circuits: {
    reading: ["BECE Integrated Science practice","/revision/bece-integrated-science/"],
    board: ["Two parallel branches","Open one branch","One complete path remains","One bulb stays on"],
    intro: "Trace a path from one terminal of the cell back to the other. In parallel, current can pass through either branch. A switch in the shared wire controls both paths.",
    method: "Trace each path through the cell",
    steps: [
      ["Start with both bulbs lit","The wire divides into two branches. Each branch contains one bulb. The branches rejoin before returning to the cell."],
      ["Remove one bulb","The gap interrupts current in that branch. You can still trace an unbroken path through the other bulb and the cell."],
      ["Predict the result","The remaining bulb stays on. Its complete path does not run through the empty socket."],
    ],
    trap: "In a series connection both bulbs share one path. Opening it breaks the circuit for both.",
    checks: [
      {question: "Both parallel bulbs are back in place and lit. What happens when the switch in the shared wire opens?", options: ["Only one goes out","Both go out","Both stay on"], correct: 1, reason: "Opening the common wire breaks the return path for both branches. Neither bulb has a complete circuit."},
      {question: "Two lit bulbs are connected in series. One is removed. What happens to the other bulb?", options: ["It goes out","It stays lit","It flashes repeatedly"], correct: 0, reason: "Both bulbs share a single path. Removing either one opens that path."},
      {question: "Bulbs A and B are lit in parallel. A switch opens only the branch containing B. Which bulbs remain lit?", options: ["B only","Both A and B","A only"], correct: 2, reason: "A still has a complete path through the cell. The open switch interrupts only B."},
    ],
    extension: ["Where would you put a single switch to control both bulbs?","Put it in a shared wire, either before the branches divide or after they rejoin. Both complete paths must pass through that switch."],
  },
  transpiration: {
    reading: ["WASSCE Biology practice","/revision/wassce-biology/"],
    board: ["Water movement in a leaf","Water evaporates","Tension increases","Water rises in xylem"],
    intro: "Water vapour leaves through tiny pores called stomata. To explain how this draws water up a stem, connect evaporation in the leaf to the water column in the xylem.",
    method: "Follow the pull from leaf to stem",
    steps: [
      ["Water evaporates","Water evaporates from moist cell walls inside the leaf. Water vapour diffuses through the stomata into drier air."],
      ["Tension develops","As water evaporates, the surfaces of the remaining water curve more sharply in tiny cell wall pores. This creates tension that draws water from the leaf veins."],
      ["Cohesion transmits the pull","Water molecules attract one another. This cohesion helps maintain a continuous column in the xylem, so tension from the leaf pulls water upwards through the stem."],
    ],
    trap: "Transpiration is the loss of water vapour. Translocation describes the movement of substances such as sugars in phloem.",
    checks: [
      {question: "With other conditions unchanged, why can more humid air slow transpiration?", options: ["The vapour gradient becomes smaller","The xylem starts carrying sugars","The air becomes drier"], correct: 0, reason: "More water vapour outside the leaf reduces the difference in vapour concentration. Net diffusion out of the leaf slows."},
      {question: "Which property helps transmit tension along the water column?", options: ["Evaporation of sugars","Cohesion between water molecules","Movement of sugars in phloem"], correct: 1, reason: "Attraction between water molecules helps the column stay together under tension."},
      {question: "What usually happens when stomata close and other conditions stay the same?", options: ["Water loss increases","Water loss stays exactly the same","Water loss decreases"], correct: 2, reason: "Closing the pores restricts the diffusion of water vapour. Some water can still escape through the cuticle."},
    ],
    extension: ["Why can a breeze increase transpiration?","Moving air carries humid air away from the leaf. With the stomata open and the surrounding air drier, this maintains a steeper water vapour gradient."],
  },
  percent: {
    reading: ['Sharing in a ratio', '/revision/bece-mathematics/sharing-in-a-ratio/'],
    board: ["Change ÷ original × 100%","50 − 40 = 10","10 ÷ 40 = 0.25","Increase = 25%"],
    intro: "Compare the change with the starting value. Reversing a change gives a different percentage because the starting value changes.",
    method: "Find the increase as a fraction of the original",
    steps: [
      ["Find the net change","50 − 40 = 10 more members. The figures give the change in membership, even if some people left."],
      ["Choose the base","The club started with 40 members. The increase is 10 ÷ 40 = 0.25 of that original membership."],
      ["Convert to a percentage","0.25 × 100% = 25%. Check by adding one quarter of 40 back to 40."],
    ],
    trap: "Dividing by 50 uses the final group as the base. The question asks about change from the original group.",
    checks: [
      {question: "Attendance rises from 60 to 72. What is the percentage increase?", options: ["12%","20%","16⅔%"], correct: 1, reason: "The increase is 12. Divide 12 by 60 and multiply by 100."},
      {question: "A fare falls from GH₵20 to GH₵15. What is the percentage decrease?", options: ["5%","33⅓%","25%"], correct: 2, reason: "The fall of GH₵5 is one quarter of the original GH₵20."},
      {question: "A team of 80 grows by 15%. What is the new total?", options: ["92","95","12"], correct: 0, reason: "15% of 80 is 12. Add the 12 new places to 80."},
    ],
    extension: ["What if the club falls back from 50 to 40?","The decrease is 10 ÷ 50 × 100% = 20%. The same change of ten is a smaller fraction of 50."],
  },
  indices: {
    reading: ['Quadratic equations', '/revision/wassce-mathematics/quadratic-equations/'],
    board: ["Root first, then power","64 raised to 2/3","∛64 = 4","4² = 16"],
    intro: "A fractional index gives two instructions. For a positive base, the denominator tells you which root to take and the numerator tells you the power.",
    method: "Work from the denominator up",
    steps: [
      ["Read the denominator","The denominator of 2/3 is 3, so look for the cube root of 64."],
      ["Check the root","4 × 4 × 4 = 64, so the cube root is 4."],
      ["Apply the numerator","The numerator is 2. Square 4 to obtain 16. Check that 16³ = 64² = 4,096."],
    ],
    trap: "Dividing 64 by three does not find its cube root. Check the root by multiplying it by itself three times.",
    checks: [
      {question: "Evaluate 81 raised to the power 3/4.", options: ["9","64","27"], correct: 2, reason: "The fourth root of 81 is 3. Cubing 3 gives 27."},
      {question: "Evaluate 25 raised to the power 3/2.", options: ["125","15","625"], correct: 0, reason: "The square root of 25 is 5, and 5³ = 125."},
      {question: "Evaluate 32 raised to the power 2/5.", options: ["8","4","16"], correct: 1, reason: "2⁵ = 32, so the fifth root is 2. Square it to get 4."},
    ],
    extension: ["Could you square 64 first?","Yes. The cube root of 4,096 is 16. Taking the root first keeps the arithmetic small."],
  },
  squares: {
    reading: ['Average speed', '/revision/nsmq-physics/average-speed/'],
    board: ["(a − b)(a + b)","98 × 102","100² − 2²","9,996"],
    intro: "When two numbers sit the same distance from a convenient midpoint, two small squares can replace a long multiplication.",
    method: "Find the midpoint and the offset",
    steps: [
      ["Locate the centre","Halfway between 98 and 102 is 100. Each number is 2 away."],
      ["Pair the factors","Write (100 − 2)(100 + 2). The two middle terms cancel when you expand."],
      ["Subtract the squares","100² − 2² = 10,000 − 4 = 9,996. A quick estimate puts the answer just below 10,000."],
    ],
    trap: "Square the midpoint, then subtract the square of the distance from the midpoint to either number. Here that gives 100² − 2². The full distance between the numbers is 4, but each is only 2 from the midpoint.",
    checks: [
      {question: "Find 47 times 53 using the same shortcut.", options: ["2,491","2,497","2,509"], correct: 0, reason: "The midpoint is 50 and the offset is 3. Calculate 2,500 − 9."},
      {question: "What is 19 × 21?", options: ["401","399","398"], correct: 1, reason: "20² − 1² = 400 − 1."},
      {question: "What is 96 × 104?", options: ["9,996","9,936","9,984"], correct: 2, reason: "Both factors are 4 from 100. Subtract 16 from 10,000."},
    ],
    extension: ["Why do the middle terms cancel?","Expanding (a − b)(a + b) gives a² + ab − ab − b². The terms +ab and −ab add to zero."],
  },
  ratio: {
    reading: ['Mean and median', '/revision/bece-mathematics/mean-and-median/'],
    board: ["3 parts to 4 parts","7 parts = 84 books","1 part = 12 books","36 + 48 = 84"],
    intro: "A ratio tells you how many equal parts belong to each share. Count all the parts before dividing the total.",
    method: "Divide once, then multiply",
    steps: [
      ["Count the parts","The shares have 3 parts and 4 parts. Together they make 7 equal parts."],
      ["Value one part","84 ÷ 7 = 12 exercise books in each part."],
      ["Build the larger share","4 × 12 = 48 books. The other share is 3 × 12 = 36 books. Check that 48 + 36 = 84."],
    ],
    trap: "Four parts represent the larger share. Divide the total by all seven parts to find the value of one part.",
    checks: [
      {question: "Share 90 pencils in the ratio 2 to 3. How many pencils are in the smaller share?", options: ["18","36","54"], correct: 1, reason: "There are five parts of 18 pencils each. Two parts make 36."},
      {question: "Share GH₵120 in the ratio 5 to 3. What is the larger share?", options: ["GH₵75","GH₵45","GH₵24"], correct: 0, reason: "Eight equal parts give GH₵15 per part. Five parts make GH₵75."},
      {question: "Red and blue beads are in the ratio 2 to 5. There are 14 red beads. How many are blue?", options: ["10","49","35"], correct: 2, reason: "Two parts are 14, so one is 7. Five parts are 35."},
    ],
    extension: ["How can you check the ratio?","Divide both 36 and 48 by 12. The result is 3 to 4, in the requested order."],
  },
  roots: {
    reading: ['Fractional indices', '/revision/wassce-mathematics/fractional-indices/'],
    board: ["Find the two factors","x² + 2x − 15 = 0","(x + 5)(x − 3) = 0","x = −5 or 3"],
    intro: "For a quadratic with leading coefficient 1, look for two numbers whose product is the constant and whose sum is the coefficient of x.",
    method: "Factorise and use the zero product rule",
    steps: [
      ["Choose the pair","5 × (−3) = −15 and 5 + (−3) = 2. The larger absolute value needs the positive sign."],
      ["Write the brackets","(x + 5)(x − 3) = 0. Expanding gives x² − 3x + 5x − 15, which matches the question."],
      ["Solve both equations","At least one factor must be zero. From x + 5 = 0 get x = −5. From x − 3 = 0 get x = 3."],
    ],
    trap: "The numbers inside the factors have the opposite signs to the roots. Substitute each result into the original equation.",
    checks: [
      {question: "Solve x² − x − 12 = 0.", options: ["−4 and 3","4 and 3","4 and −3"], correct: 2, reason: "(x − 4)(x + 3) = 0. The roots are 4 and −3."},
      {question: "Solve x² − 7x + 12 = 0.", options: ["−3 and −4","3 and 4","2 and 6"], correct: 1, reason: "The factors are (x − 3) and (x − 4). Either can be zero."},
      {question: "Which equation has roots −2 and 5?", options: ["x² − 3x − 10 = 0","x² + 3x − 10 = 0","x² − 7x + 10 = 0"], correct: 0, reason: "Expand (x + 2)(x − 5) to get x² − 3x − 10."},
    ],
    extension: ["How do you check both roots?","Substitute −5 to get 25 − 10 − 15 = 0. Substitute 3 to get 9 + 6 − 15 = 0. Both satisfy the original equation."],
  },
  angles: {
    reading: ['Sharing in a ratio', '/revision/bece-mathematics/sharing-in-a-ratio/'],
    board: ["Two equal base angles","38° + b + b = 180°","2b = 142°","b = 71°"],
    intro: "The angles opposite two equal sides are equal. Identify the angle between the equal sides before deciding whether to divide by two.",
    method: "Use the angle sum",
    steps: [
      ["Label the apex","The two equal sides meet at the 38° angle. Label each remaining angle b."],
      ["Find the total left","All three interior angles add to 180°. That leaves 180° − 38° = 142° for both base angles."],
      ["Share equally","Each base angle is 142° ÷ 2 = 71°. Check that 71° + 71° + 38° = 180°."],
    ],
    trap: "Splitting the 38° angle does not give the other two angles. Check that all three add to 180°.",
    checks: [
      {question: "Each base angle of an isosceles triangle is 64°. Find the angle between the equal sides.", options: ["52°","58°","116°"], correct: 0, reason: "The base angles total 128°. Subtract 128° from 180°."},
      {question: "The angle between the equal sides is 100°. What is each base angle?", options: ["80°","50°","40°"], correct: 2, reason: "The two angles share the remaining 80° equally."},
      {question: "One base angle is 55°. What is the apex angle?", options: ["125°","70°","62.5°"], correct: 1, reason: "Both base angles are 55°, leaving 180° − 110° = 70°."},
    ],
    extension: ["Could both base angles be 90°?","No. They would use the whole 180°, leaving no angle between the equal sides."],
  },
  trig: {
    reading: ['Quadratic equations', '/revision/wassce-mathematics/quadratic-equations/'],
    board: ["Sine of the ground angle","sin 60° = h ÷ 10","h = 10 × √3 ÷ 2","h ≈ 8.66 m"],
    intro: "A ladder, a wall and level ground form a right triangle. Identify the side opposite the given angle before choosing a trigonometric ratio.",
    method: "Relate the height to the ladder",
    steps: [
      ["Draw and label","Draw the wall vertically and the ground horizontally. The ladder is the 10 m hypotenuse. The vertical height h is opposite the 60° angle."],
      ["Choose sine","The sine of an angle is opposite divided by hypotenuse. Here sin 60° = h ÷ 10."],
      ["Solve for height","Multiply by 10. The height is 10 × √3/2 = 5√3 metres, about 8.66 m. Use degree mode on a calculator."],
    ],
    trap: "Cosine gives the horizontal distance from the wall because that side is adjacent to the given angle.",
    checks: [
      {question: "A 12 m ladder makes a 30° angle with level ground. Find its vertical reach.", options: ["10.39 m","6 m","12 m"], correct: 1, reason: "12 × sin 30° = 12 × 0.5 = 6 m."},
      {question: "How far is the foot of the original 10 m ladder from the wall?", options: ["5 m","8.66 m","10 m"], correct: 0, reason: "The horizontal side is adjacent to 60°. Its length is 10 × cos 60° = 5 m."},
      {question: "A 4 m ramp rises at 45° to level ground. What is the vertical rise?", options: ["4 m","2 m","2√2 m"], correct: 2, reason: "4 × sin 45° = 4 × √2/2 = 2√2 m."},
    ],
    extension: ["What if the given angle is measured from the wall?","The vertical height is then adjacent to that angle. For the same ladder, 10 × cos 30° gives the same 5√3 metres."],
  },
  speed: {
    reading: ['Difference of squares', '/revision/nsmq-mathematics/difference-of-squares/'],
    board: ["Distance ÷ time","3 km + 3 km = 6 km","15 + 30 = 45 min","6 ÷ 0.75 = 8 km/h"],
    intro: "Equal distances at different speeds take different amounts of time. Add the times for the two legs before dividing the whole distance by the total time.",
    method: "Calculate the two travel times",
    steps: [
      ["Time the first leg","Time equals distance divided by speed. At 12 km/h, 3 km takes 3 ÷ 12 = ¼ hour, or 15 minutes."],
      ["Time the second leg","At 6 km/h, 3 km takes 3 ÷ 6 = ½ hour, or 30 minutes."],
      ["Use the full trip","The cyclist covers 6 km in 45 minutes, or 0.75 hours. Average speed = 6 ÷ 0.75 = 8 km/h."],
    ],
    trap: "An arithmetic mean of the speeds would require equal time at each speed. Here the slower leg lasts longer.",
    checks: [
      {question: "A runner covers 2 km at 8 km/h and 2 km at 4 km/h. What is the overall speed?", options: ["6 km/h","4 km/h","5⅓ km/h"], correct: 2, reason: "The runner takes ¼ hour and ½ hour. Divide 4 km by ¾ hour to get 16/3 km/h."},
      {question: "A bus travels 30 km in 45 minutes. What is its average speed?", options: ["30 km/h","40 km/h","45 km/h"], correct: 1, reason: "45 minutes is 0.75 hours. Divide 30 by 0.75."},
      {question: "A cyclist rides for one hour at 12 km/h and one hour at 6 km/h. Find the average speed.", options: ["9 km/h","8 km/h","18 km/h"], correct: 0, reason: "The cyclist travels 18 km in two hours. Equal times allow a simple average here."},
    ],
    extension: ["What if the first cyclist also rests for 15 minutes?","Including the rest gives 60 minutes for the whole trip. Six kilometres in one hour gives an average of 6 km/h."],
  },
  median: {
    reading: ['Percentage change', '/revision/bece-mathematics/percentage-change/'],
    board: ["2, 3, 3, 4, 18","Total = 30","Mean = 30 ÷ 5 = 6","Median = 3"],
    intro: "The mean uses every value in the total. The median depends on the middle of an ordered list. Compare them when one pupil reads far more books than the others.",
    method: "Compare two measures of centre",
    steps: [
      ["Find the mean","2 + 3 + 3 + 4 + 18 = 30 books. Divide by five pupils to get a mean of 6 books."],
      ["Find the median","The values are already sorted. The third value is 3, so the median is 3 books."],
      ["Compare the results","The mean is higher by 3 books. The value 18 raises the total while the middle value stays at 3."],
    ],
    trap: "The median is the middle value after sorting. For an even number of values, average the two middle values. The middle position tells you where to look.",
    checks: [
      {question: "In 2, 3, 3, 4, 18 replace 18 with 8. What happens to both measures?", options: ["Mean 4, median 3","Mean 4, median 4","Mean 6, median 3"], correct: 0, reason: "The new total is 20. Divide by 5 to get 4. The third value is still 3."},
      {question: "Find the median of 9, 2, 7 and 3.", options: ["7","3","5"], correct: 2, reason: "Sort to get 2, 3, 7, 9. The middle values average to (3 + 7) ÷ 2 = 5."},
      {question: "Four scores have a mean of 7. Three scores are 4, 6 and 8. Find the fourth.", options: ["7","10","12"], correct: 1, reason: "The total must be 28. The known scores total 18, leaving 10."},
    ],
    extension: ["Is the mean always higher?","No. In 1, 7, 7 the mean is 5 and the median is 7. A low value can pull the mean down."],
  },
  sets: {
    reading: ['WAEC Ghana BECE Maths examiner report on Venn diagrams', 'https://waecgh.org/wp-content/uploads/2023/03/MathematicsB21.pdf#page=2'],
    intro: 'Put the number who like both foods in the overlap first. Work out each “only” region, then use the class total to find who is outside both circles.',
    method: 'Find the missing region',
    steps: [
      ['Both foods', 'Write 8 in the overlap. Those eight learners already count towards the 18 who like rice and the 16 who like yam.'],
      ['One food only', 'Rice only is 18 − 8 = 10. Yam only is 16 − 8 = 8. So 10 + 8 = 18 learners like exactly one food.'],
      ['At least one food', 'Count the three regions inside the circles once each. That gives 10 + 8 + 8 = 26. Equivalently, n(R ∪ Y) = 18 + 16 − 8 = 26.'],
      ['Neither food', 'Subtract the union from the class total. 30 − 26 = 4 learners like neither. Check all four regions add up to 30.'],
    ],
    trap: '“Rice or yam” includes learners who like both. “Exactly one” excludes the overlap. Here those answers are 26 and 18 respectively.',
    checks: [
      {question: 'Of 40 pupils, 24 play football, 19 play volleyball and 9 play both. How many play neither?', options: ['3', '6', '9'], correct: 1, reason: 'The union is 24 + 19 − 9 = 34. That leaves 40 − 34 = 6 outside both teams.'},
      {question: 'In a class of 35, 4 pupils read neither newspaper. If 20 read A and 17 read B, how many read both?', options: ['6', '2', '10'], correct: 0, reason: '31 read at least one paper. The total of the separate counts is 37, so 37 − 31 = 6 pupils were counted twice.'},
      {question: 'At a school fair, 15 learners bought juice, 12 bought fruit and 5 bought both. How many bought exactly one item type?', options: ['22', '27', '17'], correct: 2, reason: 'Juice only is 10 and fruit only is 7. Their sum is 17. The union of 22 would include the five who bought both.'},
    ],
    extension: ['Can you find “neither” without a class total?', 'You can calculate the union from the two set totals and the overlap. You still need the total number surveyed, or equivalent information, to count the people outside both circles.'],
  },
  equations: {
    reading: ['Mathematics teaching guide on elimination', 'https://curriculumresources.edu.gh/wp-content/uploads/2026/06/TM_MATHEMATICS-_online.pdf#page=64'],
    intro: 'Look for coefficients of the same size. If their signs are opposite, add the equations. If the signs match, subtract one equation from the other. Either way, one variable disappears.',
    method: 'Eliminate y, then check both values',
    steps: [
      ['Line up like terms', 'Place x under x and y under y. The coefficients of y are +1 and −1, so adding the left sides gives x + x + y − y = 2x.'],
      ['Add the right sides too', '10 + 2 = 12. The new equation is 2x = 12. Divide both sides by 2 to get x = 6.'],
      ['Substitute', 'Use x + y = 10. Replacing x by 6 gives 6 + y = 10, so y = 4.'],
      ['Check the pair', '6 + 4 = 10 and 6 − 4 = 2. Both equations hold. The question asks for x, so report 6.'],
    ],
    trap: 'When subtracting, put the entire second equation in brackets. For example, (3x + y) − (x + y) becomes 3x + y − x − y, leaving 2x.',
    checks: [
      {question: 'If 3x + y = 17 and x + y = 9, what is x?', options: ['4', '5', '8'], correct: 0, reason: 'Subtract the second equation from the first. The y terms cancel and 2x = 8. Hence x = 4 and y = 5.'},
      {question: 'If 2x + 3y = 19 and x + y = 7, what is y?', options: ['2', '3', '5'], correct: 2, reason: 'Double the second equation to get 2x + 2y = 14. Subtract it from the first. This leaves y = 19 − 14 = 5. Check with x = 2.'},
      {question: 'Two notebooks and a pen cost GH₵17. A notebook and a pen cost GH₵10. What does one pen cost?', options: ['GH₵7', 'GH₵3', 'GH₵5'], correct: 1, reason: 'Write 2n + p = 17 and n + p = 10. Subtract to find n = 7. The question asks for the pen, so p = 10 − 7 = GH₵3.'},
    ],
    extension: ['When would substitution be quicker?', 'If one variable is already on its own, replace it directly. For y = 2x and x + y = 12, write x + 2x = 12. Then x = 4 and y = 8.'],
  },
  comparison: {
    reading: ['Year 2 Literature in English on figurative language', 'https://curriculumresources.edu.gh/wp-content/uploads/2025/10/Literature-In-English_LM_Y2_Learner-Edition_Online.pdf#page=145'],
    intro: 'A simile makes a comparison explicit, often using “like” or “as”. A metaphor describes one thing as another. First identify the two things being compared, then explain the quality they share.',
    method: 'Build a complete English answer',
    steps: [
      ['Name the two things', 'The sentence compares the way the soldier fought with the way a lion might fight.'],
      ['Find the signal', '“Like” connects the soldier’s action to the animal. That makes this a simile. “The soldier was a lion in battle” would make a similar point through a metaphor.'],
      ['Explain the effect', 'Choose a trait that fits the scene. A lion suggests courage or ferocity in a fight. Its colour and size are irrelevant here.'],
      ['Write a model answer', '“The writer uses a simile. Comparing the soldier to a lion makes his courage and fierce determination in battle vivid.”'],
    ],
    trap: '“Ama likes music” expresses a preference. “Kofi works as a nurse” names a job. Neither sentence compares unlike things for effect.',
    checks: [
      {question: '“After the final whistle, the stands were a sea of flags.” Which device creates the picture?', options: ['Simile', 'Metaphor', 'Personification'], correct: 1, reason: 'The crowd of flags is called a sea. The image suggests a wide, moving mass, like waves across water.'},
      {question: 'Which sentence uses a simile?', options: ['I like the sound of rain.', 'She spoke as the captain.', 'Her voice was as soft as rain.'], correct: 2, reason: '“As soft as” compares the sound of her voice with rain. The first sentence states a preference and the second names a role.'},
      {question: '“The news spread like harmattan fire.” What does the comparison emphasise?', options: ['How rapidly the news travelled', 'The heat of the afternoon', 'The colour of the sky'], correct: 0, reason: 'Dry vegetation can let fire spread quickly. That speed is the quality transferred to the movement of news from person to person.'},
    ],
    extension: ['Can a metaphor appear without “is” or “was”?', 'Yes. In “The idea took root”, the verb gives an idea the behaviour of a plant. It suggests that the idea became established and began to grow.'],
  },
  water: {
    reading: ['Chemistry Section 8 on intermolecular bonding', 'https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Chemistry-Section-8-LVersion.pdf#page=6'],
    intro: 'Inside one water molecule, each oxygen–hydrogen bond is polar covalent. Between neighbouring water molecules, the partly positive hydrogen of one can form a hydrogen bond with the oxygen of another.',
    method: 'Listen for “within” or “between”',
    steps: [
      ['Within one H₂O molecule', 'Oxygen has six valence electrons and each hydrogen has one. Oxygen shares one pair of electrons with each hydrogen. Two lone pairs remain on oxygen.'],
      ['Why the bonds are polar', 'Oxygen attracts the shared electrons more strongly. It carries a partial negative charge (δ−). Each hydrogen carries a partial positive charge (δ+). The whole molecule is neutral.'],
      ['Between two molecules', 'A partially positive hydrogen on one molecule is attracted to a lone pair on a nearby oxygen. The dotted line in the diagram represents this hydrogen bond.'],
      ['Give the shortest precise answer', 'The question asks about atoms within H₂O. Answer “covalent bonds”, or more precisely “polar covalent bonds”.'],
    ],
    trap: 'Boiling water separates molecules by overcoming intermolecular attractions. The water vapour is still H₂O. Breaking O–H bonds would change the molecules themselves.',
    checks: [
      {question: 'Which force helps give water a higher boiling point than hydrogen sulfide?', options: ['Ionic bonding', 'Metallic bonding', 'Hydrogen bonding'], correct: 2, reason: 'Water molecules form an extensive hydrogen-bond network. More energy is needed to separate them than to overcome the weaker attractions in H₂S.'},
      {question: 'How many shared electron pairs form the two O–H bonds in a single H₂O molecule?', options: ['Two', 'Four', 'One'], correct: 0, reason: 'Each single bond contains one shared pair. Oxygen also has two lone pairs, which are not shared.'},
      {question: 'Why does a water molecule have a net dipole?', options: ['It has a positive net charge.', 'Its polar bonds form a bent shape.', 'Its two bonds cancel exactly.'], correct: 1, reason: 'The O–H bond dipoles point towards oxygen at an angle of about 104.5° to each other. Their vector sum is non-zero even though the molecule is neutral.'},
    ],
    extension: ['Is every attraction between water molecules a hydrogen bond?', 'Water molecules also experience dispersion forces. In a speed round, listen for the specific attraction being described. A dotted line from an O-bound hydrogen to another oxygen usually represents hydrogen bonding.'],
  },
}
