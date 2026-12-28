import type { Item } from './readiness';

const biology:Item[]=[
 ['Cells','Which structure controls movement of substances into and out of a cell?','Cell membrane','Nucleus','Cell wall','Ribosome'],
 ['Cells','Which structure is the main site of aerobic respiration in a plant cell?','Mitochondrion','Chloroplast','Vacuole','Cell wall'],
 ['Nutrition','Which nutrient is broken down into amino acids during digestion?','Protein','Starch','Fat','Cellulose'],
 ['Nutrition','How do villi help the small intestine absorb nutrients?','Increase surface area','Make bile','Store glucose','Break down fibre'],
 ['Transport','Which tissue carries water from roots towards leaves?','Xylem','Phloem','Epidermis','Cambium'],
 ['Transport','Which blood component carries most of the oxygen in humans?','Red blood cells','Plasma','White blood cells','Platelets'],
 ['Ecology','Grass → grasshopper → frog. Which organism is the primary consumer?','Grasshopper','Grass','Frog','Soil bacterium'],
 ['Ecology','What is the main role of decomposers in nutrient cycling?','Break down dead matter','Capture sunlight','Produce rain','Pollinate flowers'],
 ['Inheritance','Which molecule carries genetic information in a human chromosome?','DNA','Starch','Glucose','Water'],
 ['Inheritance','A parent has genotype Aa. What fraction of gametes is expected to carry a?','1/2','1/4','3/4','All']
];
const chemistry:Item[]=[
 ['Atomic structure','An atom contains 11 protons and 12 neutrons. What is its mass number?','23','11','12','1'],
 ['Atomic structure','What do isotopes of one element have in common?','Proton number','Neutron number','Mass number','Atomic mass'],
 ['Bonding','What holds the ions together in solid sodium chloride?','Attraction of opposite charges','Shared electron pairs','Hydrogen bonds','Attraction between nuclei'],
 ['Bonding','How many electron pairs are shared between the two atoms in O₂?','2','1','3','4'],
 ['Acids and bases','Which pH indicates the most acidic solution?','2','6','7','11'],
 ['Acids and bases','Which salt forms when hydrochloric acid reacts with sodium hydroxide?','Sodium chloride','Sodium nitrate','Sodium sulfate','Sodium carbonate'],
 ['Equations','Balance: 2H₂ + O₂ → ?H₂O. Which coefficient is missing?','2','1','3','4'],
 ['Equations','How many oxygen atoms are represented by 3CO₂?','6','2','3','5'],
 ['Separation','Which method separates insoluble sand from water?','Filtration','Chromatography','Titration','Electrolysis'],
 ['Separation','How can you collect pure water from a salt solution?','Simple distillation','Filtration','Decanting','Sieving']
];
const english:Item[]=[
 ['Agreement','Each of the players ___ a jersey.','has','have','having','are having'],
 ['Agreement','The books on the shelf ___ mine.','are','is','was','be'],
 ['Tenses','By the time Ama arrived, the bus ___ already left.','had','has','will','is'],
 ['Tenses','Yesterday, Kofi ___ to the library.','went','goes','going','has gone'],
 ['Vocabulary','Which word is closest in meaning to “scarce”?','Rare','Plentiful','Cheap','Large'],
 ['Vocabulary','Which word is the opposite of “expand”?','Shrink','Extend','Stretch','Grow'],
 ['Punctuation','Which phrase means the bags belonging to several girls?','The girls’ bags','The girl’s bags','The girls bags','The girls bag’s'],
 ['Punctuation','Which sentence is a correctly punctuated direct question?','Where is Esi?','Where is Esi.','Where, is Esi.','Where is Esi;'],
 ['Inference','Esi folded her wet umbrella as she entered. What most likely happened outside?','It rained','It snowed heavily','A bus broke down','The sun set'],
 ['Inference','After reading the timetable, Kojo ran to the platform. What is most likely?','He feared missing a train','He had lost a book','He wanted a meal','He was buying shoes']
];
const integrated:Item[]=[
 ...biology.slice(0,2), ...chemistry.slice(8,10),
 ['Energy','Which device converts sunlight directly into electricity?','Solar cell','Battery','Loudspeaker','Electric motor'],
 ['Energy','When a mango falls, its gravitational potential energy mainly becomes what?','Kinetic energy','Chemical energy','Electrical energy','Nuclear energy'],
 ['Soil','Which practice reduces erosion on a sloping farm?','Planting along contours','Removing ground cover','Burning crop residues','Ploughing straight downhill'],
 ['Soil','Which soil usually allows water to drain fastest?','Sandy soil','Clay soil','Silty clay','Clay loam'],
 ['Water cycle','What is the change from liquid water to water vapour called?','Evaporation','Condensation','Freezing','Melting'],
 ['Water cycle','What process forms tiny liquid droplets in clouds from water vapour?','Condensation','Evaporation','Melting','Infiltration']
];
export const extraItems:Record<string,Item[]>={Biology:biology,Chemistry:chemistry,'English Language':english,'Integrated Science':integrated,
 'Agricultural Science':[
 ['Soil','Which soil constituent improves water retention as plant residues decompose?','Humus','Gravel','Coarse sand','Rock fragments'],
 ['Soil','Which tool is used to collect soil samples from a specified depth?','Soil auger','Secateurs','Rake','Sickle'],
 ['Crops','Which crop forms root nodules with nitrogen-fixing bacteria?','Cowpea','Maize','Cassava','Rice'],
 ['Crops','Which planting material is commonly used to propagate cassava?','Stem cuttings','Bulbs','Suckers','Leaf blades'],
 ['Livestock','What is the main purpose of isolating newly purchased animals?','Reduce disease spread','Increase litter size','Change coat colour','Shorten gestation'],
 ['Livestock','Which animal is a ruminant?','Goat','Pig','Chicken','Rabbit'],
 ['Farm records','Where should a farmer record daily cash receipts and payments?','Cash book','Weather log','Breeding record','Field map'],
 ['Farm records','Sales are GH₵900 and total costs are GH₵650. What is the profit?','GH₵250','GH₵1,550','GH₵650','GH₵900'],
 ['Post-harvest','Why dry maize grain before storage?','Limit mould growth','Increase moisture','Encourage germination','Increase grain mass'],
 ['Post-harvest','Which practice groups tomatoes by size and quality for sale?','Grading','Threshing','Winnowing','Pruning']
 ]};
