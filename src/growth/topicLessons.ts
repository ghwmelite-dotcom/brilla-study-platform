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
