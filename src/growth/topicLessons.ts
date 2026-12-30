import type { Topic } from '../../shared/revisionTopics'

export interface Check {
  question: string
  options: [string, string, string]
  correct: number
  reason: string
}

interface Lesson {
  reading: [string, string]
  intro: string
  method: string
  steps: [string, string][]
  trap: string
  checks: Check[]
  extension: [string, string]
}

export const lessons: Record<Topic['id'], Lesson> = {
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
