/* MJB ADHD brain console (R2.3 science-verified RC): all content lives here, none in the engine.
   Every number below has a source key that resolves in REFS. */

const REFS = {
  heiss:      ['Heiss 2004', 'Glucose use in small brain regions, high-resolution PET, 9 healthy adults (Table 1, per 100 g)', 'https://jnm.snmjournals.org/content/45/11/1811'],
  huisman:    ['Huisman 2012', 'Blood flow and glucose use, high-resolution PET, healthy men (Table 1, per cm³, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', 'https://doi.org/10.1186/2191-219X-2-63'],
  kessler:    ['Kessler 1993', 'Dopamine D2 receptors in 23 regions, six post-mortem brains', 'https://doi.org/10.1016/0006-8993(93)90878-q'],
  hall:       ['Hall 1994', 'D1 and D2 receptors in post-mortem human brain', 'https://doi.org/10.1038/sj.npp.1380111'],
  nye:        ['Nye 2008', 'Serotonin transporter PET (HOMADAM), Table 3 arterial-input two-parameter model, 5 participants', 'https://doi.org/10.2967/jnumed.108.054262'],
  arakawa:    ['Arakawa 2008', 'Noradrenaline transporter PET, 10 healthy men, indirect kinetic method', 'https://doi.org/10.2967/jnumed.108.051292'],
  norgaard:   ['Nørgaard 2021', 'Benzodiazepine binding sites on GABA-A receptors; Braestrup 1977 post-mortem series (1–4 donors per region)', 'https://doi.org/10.1016/j.neuroimage.2021.117878'],
  okkels:     ['Okkels 2023', 'Marker of cholinergic nerve terminals (FEOBV PET), Table 1, 20 healthy older adults', 'https://doi.org/10.1016/j.neuroimage.2023.119908'],
  petrou:     ['Petrou 2014', 'First human acetylcholine-terminal scans', 'https://doi.org/10.2967/jnumed.113.124792'],
  hh:         ['Herculano-Houzel 2009', 'Neuron counts in the human brain', 'https://doi.org/10.3389/neuro.09.031.2009'],
  german:     ['German 1988', 'Human locus coeruleus cell counts, Table 4, four older donors', 'https://doi.org/10.1523/JNEUROSCI.08-05-01776.1988'],
  hoog17:     ['Hoogman 2017', 'ENIGMA deep-brain volumes, 1,713 people with ADHD and 1,529 without (Table 2)', 'https://doi.org/10.1016/S2215-0366(17)30049-4'],
  hoog19:     ['Hoogman 2019', 'ENIGMA cortex measurements, 2,246 people with ADHD and 1,934 without (Table 1)', 'https://doi.org/10.1176/appi.ajp.2019.18091033'],
  cortese:    ['Cortese 2012', 'Meta-analysis of 55 brain-activity studies in ADHD', 'https://doi.org/10.1176/appi.ajp.2012.11101521'],
  volkow:     ['Volkow 2009', 'Dopamine markers, 53 unmedicated adults with ADHD and 44 controls', 'https://doi.org/10.1001/jama.2009.1308'],
  fusar:      ['Fusar-Poli 2012', 'Meta-analysis of nine striatal dopamine-transporter studies in ADHD', 'https://doi.org/10.1176/appi.ajp.2011.11060940'],
  valera:     ['Valera 2007', 'Meta-analysis of brain-structure studies in ADHD', 'https://doi.org/10.1016/j.biopsych.2006.06.011'],
  vanicek:    ['Vanicek 2014', 'Noradrenaline transporter PET in 22 adults with ADHD and 22 controls', 'https://pubmed.ncbi.nlm.nih.gov/25338091/'],
  arnsten:    ['Arnsten 2011', 'How noradrenaline and dopamine tune the prefrontal cortex', 'https://doi.org/10.1016/j.biopsych.2011.01.027'],
  bymaster:   ['Bymaster 2002', 'Atomoxetine in rat prefrontal cortex (animal context)', 'https://doi.org/10.1016/S0893-133X(02)00346-9'],
  szcz:       ['Szczepanski 2014', 'What prefrontal injuries show about behaviour', 'https://doi.org/10.1016/j.neuron.2014.08.011'],
  naga:       ['Nagaratnam 2004', 'Akinetic mutism after stroke, eight patients', 'https://doi.org/10.1016/j.jocn.2003.04.002'],
  mega:       ['Mega 1997', 'Akinetic mutism and frontal-subcortical circuits', 'https://pubmed.ncbi.nlm.nih.gov/9359123/'],
  corb:       ['Corbetta 2011', 'Spatial neglect and attention networks', 'https://doi.org/10.1146/annurev-neuro-061010-113731'],
  binder:     ['Binder 2017', "What Wernicke's area does and doesn't do", 'https://doi.org/10.1007/s11910-017-0764-8'],
  matchin:    ['Matchin 2022', 'Left temporal injuries, speech sound disruption and word comprehension', 'https://pubmed.ncbi.nlm.nih.gov/35727949/'],
  saionz:     ['Saionz 2022', 'Vision loss and retraining after stroke', 'https://doi.org/10.1016/B978-0-12-819410-2.00030-8'],
  cavanaugh:  ['Visual training trial 2020', 'Controlled trial of visual field training after stroke', 'https://pubmed.ncbi.nlm.nih.gov/33242498/'],
  naqvi:      ['Naqvi 2007', 'Insula damage and quitting smoking', 'https://doi.org/10.1126/science.1135926'],
  critchley:  ['Critchley 2004', 'Neural systems supporting interoceptive awareness (heartbeat)', 'https://doi.org/10.1038/nn1176'],
  khalsa:     ['Khalsa 2009', 'Pathways of interoceptive awareness after insula and ACC damage', 'https://doi.org/10.1038/nn.2411'],
  bhatia:     ['Bhatia & Marsden 1994', '240 people with basal ganglia injuries', 'https://doi.org/10.1093/brain/117.4.859'],
  salam:      ['Salamone & Correa 2012', 'What accumbens dopamine does for effort and persistence', 'https://doi.org/10.1016/j.neuron.2012.10.021'],
  salam91:    ['Salamone 1991', 'Rat effort experiment: accumbens dopamine disruption and food effort', 'https://pubmed.ncbi.nlm.nih.gov/1780422/'],
  manto:      ['Manto 2012', 'Cerebellar motor-control consensus review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4347949/'],
  bass:       ['Bassetti 1996', 'Sleep after paramedian thalamic stroke, 12 patients', 'https://doi.org/10.1002/ana.410390409'],
  scov:       ['Scoville & Milner 1957', 'Memory after hippocampal surgery (H.M.)', 'https://doi.org/10.1136/jnnp.20.1.11'],
  fein:       ['Feinstein 2011', 'Patient SM and external threat responses', 'https://doi.org/10.1016/j.cub.2010.11.042'],
  feinco2:    ['Feinstein 2013', 'Carbon dioxide challenge triggered fear and panic in patients with amygdala damage', 'https://doi.org/10.1038/nn.3323'],
  than:       ['Thannickal 2000', 'Hypocretin cell loss in human narcolepsy, four autopsy cases', 'https://doi.org/10.1016/s0896-6273(00)00058-1'],
  post:       ['Postuma & Lang 2003', 'Hemiballism revisited', 'https://doi.org/10.1016/s1474-4422(03)00554-4'],
  fearn:      ['Fearnley & Lees 1991', 'Pigmented cell loss in the substantia nigra in Parkinson’s disease', 'https://doi.org/10.1093/brain/114.5.2283'],
  riedel:     ['Riedel 2002', 'Lowering tryptophan: memory consolidation and mood effects', 'https://doi.org/10.1016/s0889-1591(02)00013-2'],
  aston:      ['Aston-Jones & Cohen 2005', 'Two modes of the locus coeruleus, monkey recordings', 'https://doi.org/10.1146/annurev.neuro.28.061604.135709'],
  smithp:     ['Smith & Parent 1988', 'Subthalamic cells contain glutamate and not GABA, squirrel monkeys', 'https://doi.org/10.1016/0006-8993(88)90177-1'],
  nambu00:    ['Nambu 2000', 'Functional evidence for excitatory subthalamic glutamate signals to pallidal targets', 'https://pubmed.ncbi.nlm.nih.gov/20074618/'],
  celeb:      ['Celebisoy 2007', 'Hand weakness after motor-strip stroke, 8 patients', 'https://doi.org/10.1097/NRL.0b013e31814db093'],
  bassp:      ['Bassetti 1993', 'Sensory changes after parietal stroke, 20 patients', 'https://doi.org/10.1212/wnl.43.10.1942'],
  schma:      ['Schmahmann & Sherman 1998', 'Executive difficulties after cerebellar injury, 20 patients', 'https://doi.org/10.1093/brain/121.4.561'],
  ren19:      ['Ren 2019', 'Dorsal and median raphe serotonin anatomy in rodent studies', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7326349/'],
  lanciego:   ['Lanciego 2012', 'Basal ganglia circuit review (external and internal pallidal segments)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3082737/'],
  asanuma:    ['Asanuma 1983', 'Cerebellar motor relay via deep cerebellar nuclei to thalamus', 'https://pubmed.ncbi.nlm.nih.gov/3097782/'],
  schmid:     ['Schmid 2010', 'Visual relay: lateral geniculate nucleus to primary visual cortex', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3039256/'],
  entorhinal: ['Entorhinal relay review', 'Temporal association areas via medial temporal relays to hippocampus', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12889097/'],
  shenhav:    ['Shenhav 2013', 'Expected value of control theory and dorsal anterior cingulate', 'https://pubmed.ncbi.nlm.nih.gov/23889930/'],
  heimer:     ['Heimer 1991', 'Accumbens core and shell projections to ventral pallidum', 'https://pubmed.ncbi.nlm.nih.gov/2057066/'],
  usuda:      ['Usuda 1998', 'Restricted projection from part of accumbens core to globus pallidus in rat', 'https://pubmed.ncbi.nlm.nih.gov/9630528/']
};

const FAM = {
  control: ['Control', '#ffc44d'], senses: ['Senses and space', '#2fe0ff'], action: ['Action', '#ff7a4d'],
  drive: ['Drive and memory', '#ff4a9e'], supply: ['Relay and supply', '#6dffc0']
};

/* top = display maximum for that marker in the cited study */
const CHEM = {
  da:   {name: 'Dopamine',      col: '#ffb52e', what: 'D₂ receptor binding density', unit: 'pmol/g', top: 16.6, ref: 'kessler', from: 'nigra'},
  ht:   {name: 'Serotonin',     col: '#ff4a9e', what: 'serotonin transporter binding potential (Nye Table 3, arterial-input 2-parameter model, n = 5)', unit: 'BP', top: 3.84, ref: 'nye', from: 'raphe'},
  na:   {name: 'Noradrenaline', col: '#2fe0ff', what: 'noradrenaline transporter binding potential (Arakawa, indirect kinetic method)', unit: 'BP', top: 0.54, ref: 'arakawa', from: 'lc'},
  ach:  {name: 'Acetylcholine', col: '#b6f24a', what: 'marker of cholinergic nerve terminals (illustrative tiers: High, Middle, Low)', unit: 'tier', top: 1, ref: 'okkels', from: null},
  gaba: {name: 'GABA',          col: '#9b86ff', what: 'benzodiazepine binding sites on GABA-A receptors (1–4 donors per region)', unit: 'pmol/g', top: 860, ref: 'norgaard', from: null}
};
const TIER = {High: 1, Middle: .5, Low: .15};

/* burn = estimated resting glucose use, µmol/100 g/min.
   Heiss Table 1 reports per 100 g. Huisman Table 1 reports per cm³; cortical values are converted ≈ ×100/1.04 assuming 1.04 g/cm³. */
const PARTS = [
  {id: 'prefrontal', name: 'Prefrontal cortex', part: 'Task scheduler', fam: 'control', mesh: ['c:prefrontal'], ex: [34, 52, 26],
   job: 'Keeps a goal in mind, picks what comes next and holds back what can wait.',
   chem: {da: [.185, '0.17–0.20 pmol/g'], ht: [.44, '0.44 BP'], ach: 'Low', gaba: [860, '860 pmol/g (inferior frontal)']},
   burn: 34.6, burnT: '34.6 µmol/100 g/min (upper frontal cortex; Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: 'Upper frontal cortex 34.6', burnRef: ['huisman'],
   spec: 'In six post-mortem brains, D₂ binding density was roughly 80–100 times higher in the striatum than in frontal cortex. A separate study found D₁ densities four to seven times D₂ in several cortical and limbic areas. Too much or too little dopamine or noradrenaline can impair prefrontal function.', specR: ['kessler', 'hall', 'arnsten'],
   adhd: ['activity', 'Some frontal areas showed lower activity during tasks in younger and adult ADHD groups. In a separate study, children aged 4–14 had slightly less surface area in several frontal regions. Older groups showed no significant difference.', ['cortese', 'hoog19']],
   off: ['People', 'Injury can make it harder to plan and follow through.', ['szcz']],
   links: [['Frontal lobe in the atlas', '/brain/#/brain/frontal'], ['Knowing what to do and getting started', '/brain/#/mechanisms/executive-dysfunction-initiation'], ['The inverted U and D1 receptors', '/brain/#/mechanisms/inverted-u-response']]},

  {id: 'cingulate', name: 'Cingulate cortex', part: 'Priority monitor', fam: 'control', mesh: ['c:cingulate'], ex: [10, 6, 78],
   job: 'One theory is that the dorsal anterior cingulate helps weigh the effort and likely benefit of applying more control.', jobR: ['shenhav'],
   chem: {da: [.26, '0.26 pmol/g (anterior cingulate)'], ht: [.68, '0.68 BP'], ach: 'Middle'},
   chemNote: 'These routes run from the insula to the anterior cingulate and from there to the accumbens and locus coeruleus.',
   burn: 34.1, burnT: 'Front 28.8 · back 39.4 µmol/100 g/min (display midpoint 34.1; Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: 'Front 28.8 · back 39.4', burnRef: ['huisman'],
   spec: 'In one PET study the back of the cingulate used about 37% more glucose per unit volume than the front.', specR: ['huisman'],
   adhd: ['size', 'Children with ADHD had slightly less surface area in parts of the anterior and posterior cingulate. The study detected no significant difference in the older groups.', ['hoog19']],
   off: ['People', 'A stroke affecting the anterior cingulate or its connections can leave someone awake but rarely starting movements or speaking. This can resemble depression.', ['naga', 'mega']],
   links: [['Cingulate cortex in the atlas', '/brain/#/brain/cingulate'], ['The cost of compensation', '/brain/#/mechanisms/cost-of-compensation']]},

  {id: 'sensorimotor', name: 'Motor and touch strip', part: 'Input and output board', fam: 'action', mesh: ['c:sensorimotor'], ex: [44, 0, 52],
   job: 'Sends movement commands out, and takes touch and position signals in.',
   chem: {ach: 'Low', gaba: [760, '760 pmol/g (inferior central cortex)']},
   burn: 32.7, burnT: '32.7 µmol/100 g/min (Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: '32.7', burnRef: ['huisman'],
   spec: 'In four brains, inferior central cortex averaged 760 pmol/g of binding sites on GABA-A receptors.', specR: ['norgaard'],
   adhd: ['activity', 'Some sensorimotor regions showed higher task-related activity in children with ADHD.', ['cortese']],
   off: ['People', 'Eight people had weakness in the hand opposite a motor-strip stroke. In another series, 20 people with parietal strokes had sensory changes with little or no weakness.', ['celeb', 'bassp']],
   links: [['Frontal lobe in the atlas', '/brain/#/brain/frontal']]},

  {id: 'parietal', name: 'Parietal cortex', part: 'Spatial mapper', fam: 'senses', mesh: ['c:parietal'], ex: [42, -44, 46],
   job: 'Combines touch, vision and limb position so you know where things are and where to look.',
   chem: {ach: 'Low'},
   burn: 35.6, burnT: '35.6 µmol/100 g/min (Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: '35.6', burnRef: ['huisman'],
   spec: 'In one PET study, estimated resting glucose use per unit volume here was about a quarter above the total grey matter average.', specR: ['huisman'],
   adhd: ['activity', 'Parts of the frontoparietal network showed lower task-related activity in both younger and adult ADHD groups.', ['cortese']],
   off: ['People', 'After damage to right-sided attention networks, people may miss things on the left even when their eyes work.', ['corb']],
   links: [['Parietal lobe in the atlas', '/brain/#/brain/parietal'], ['Large scale brain networks', '/science/process-atlas/f10/']]},

  {id: 'temporal', name: 'Temporal cortex', part: 'Sound and language decoder', fam: 'senses', mesh: ['c:temporal'], ex: [62, 6, -26],
   job: 'Turns sound into recognisable speech and links it to what you know.',
   chem: {da: [.385, '0.31–0.46 pmol/g'], ach: 'Low', gaba: [670, '670 pmol/g']},
   burn: 31.7, burnT: '31.7 µmol/100 g/min (upper temporal cortex, Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: 'Upper temporal cortex 31.7', burnRef: ['huisman'],
   spec: 'In six brains, D₂ binding density in two temporal areas was about twice the frontal value and far below the striatal value.', specR: ['kessler'],
   adhd: ['size', 'In the ADHD group aged 4–14, some temporal regions had slightly less surface area and the temporal pole was slightly thinner. Older groups showed no significant difference.', ['hoog19']],
   off: ['People', 'Some left-sided injuries disrupt the sounds needed for speech while sparing word comprehension. Other temporal injuries also impair understanding.', ['binder', 'matchin']],
   links: [['Temporal lobe in the atlas', '/brain/#/brain/temporal'], ['Following the beat and losing the words', '/brain/#/mechanisms/sensory-processing-music-lyrics']]},

  {id: 'occipital', name: 'Visual cortex', part: 'Graphics processor', fam: 'senses', mesh: ['c:occipital'], ex: [22, -66, 4],
   job: 'Breaks what you see into edges, contrast and movement.',
   chem: {ht: [.41, '0.41 BP'], ach: 'Low', gaba: [840, '840 pmol/g']},
   burn: 33.7, burnT: '33.7 µmol/100 g/min (Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: '33.7', burnRef: ['huisman'],
   spec: 'Occipital tissue had relatively high GABA-A binding. In a separate PET study, serotonin transporter binding potential was about nine times higher in the dorsal raphe than here.', specR: ['norgaard', 'nye'],
   adhd: ['activity', 'In adults with ADHD, some visual network regions showed higher task-related activity.', ['cortese']],
   off: ['People', 'A stroke here can remove part or all of the opposite side of vision in both eyes. Some visual skills can improve with practice. How much of the visual field returns varies.', ['saionz', 'cavanaugh']],
   links: [['Occipital lobe in the atlas', '/brain/#/brain/occipital']]},

  {id: 'insula', name: 'Insula', part: 'Body sensor hub', fam: 'senses', mesh: ['c:insula'], ex: [54, 14, 8],
   job: 'Reads signals from inside the body and ties them to attention and emotion.',
   chem: {ach: 'Middle'},
   burn: 31.7, burnT: '31.7 µmol/100 g/min (Huisman Table 1, converted ≈ ×100/1.04 assuming 1.04 g/cm³)', burnList: '31.7', burnRef: ['huisman'],
   spec: 'In 20 older adults, a marker of cholinergic nerve terminals was higher here than in most surrounding cortex.', specR: ['okkels'],
   adhd: ['size', 'Children with ADHD had slightly less insular surface area on average (d = −0.12). This finding did not pass the study’s separate validation step.', ['hoog19']],
   off: ['People', 'Among smokers who quit after brain injury, those with insula damage more often reported quitting quickly and easily without cravings or relapse.', ['naqvi']],
   links: [['Insular cortex in the atlas', '/brain/#/brain/insula']]},

  {id: 'striatum', name: 'Dorsal striatum · caudate and putamen', part: 'Action launcher', fam: 'action', mesh: ['caudate', 'putamen'], ex: [20, 16, 12],
   job: 'Takes requests from the cortex and helps decide which action gets to start. The nucleus accumbens belongs to the ventral striatum and is shown separately.',
   chem: {da: [16.6, '16.5–16.6 pmol/g'], ht: [1.95, '1.83–2.06 BP'], na: {refRegion: true, label: 'Reference region (Arakawa, caudate)'}, ach: 'High', gaba: [400, '360–440 pmol/g']},
   burn: 40.2, burnT: 'Putamen 40.2 · caudate 32.6 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: 'Putamen 40.2 · caudate 32.6', burnRef: ['heiss'],
   heat: {caudate: 32.6, putamen: 40.2},
   spec: 'D₂ binding density was about 80–100 times the frontal value. A separate PET study found a strong cholinergic signal here. Another study used the caudate as its comparison region for noradrenaline transporters.', specR: ['kessler', 'okkels', 'arakawa'],
   adhd: ['size', 'Very slightly smaller on average: caudate d = −0.11, putamen d = −0.14. Strongest in children, not significant in adults.', ['hoog17']],
   off: ['People', 'In published cases, 28% with caudate damage showed a loss of initiative. Dystonia was reported in 49% with damage to the putamen or pallidum. These selected cases cannot predict individual risk.', ['bhatia']],
   links: [['Striatum in the atlas', '/brain/#/brain/striatum'], ['Can acetylcholine trigger dopamine locally?', '/brain/#/mechanisms/acetylcholine-local-trigger'], ['DAT uptake and ion gradients', '/science/process-atlas/f34/']]},

  {id: 'accumbens', name: 'Nucleus accumbens', part: 'Effort allocator', fam: 'drive', mesh: ['accumbens'], ex: [14, 34, -16],
   job: 'Helps set how much effort a goal is worth.',
   chem: {da: [7.2, '7.2 pmol/g'], ach: {tier: 'High', label: 'High · FEOBV uptake ratio 7.23 (Okkels Table 1)'}},
   wireNote: 'Accumbens → ventral pallidum (not drawn as a 3D arrow because this mesh does not model the ventral pallidum; rat tracing also found a more restricted projection to globus pallidus from part of the core).', wireNoteR: ['heimer', 'usuda'],
   burn: 32.3, burnT: '32.3 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: '32.3', burnRef: ['heiss'],
   spec: 'Dopamine here helps regulate the effort animals put into a task and how long they persist.', specR: ['salam'],
   adhd: ['size', 'Volume was slightly smaller on average (d = −0.15). A separate PET study of 53 unmedicated adults with ADHD and 44 controls found lower availability of D₂/D₃ receptors and dopamine transporters in the left accumbens.', ['hoog17', 'volkow']],
   off: ['Rats', 'Disrupting dopamine here reduced work for preferred food. The rats ate more of the food available without effort.', ['salam', 'salam91']],
   links: [['Striatum in the atlas', '/brain/#/brain/striatum'], ['No single dopamine story', '/guide/static/evidence/heterogeneity/']]},

  {id: 'pallidum', name: 'Globus pallidus', part: 'Output brake', fam: 'action', mesh: ['pallidum'], ex: [34, -2, -8],
   job: 'The outer segment helps regulate the circuit. The inner segment sends inhibitory signals to the thalamus and other targets.', jobR: ['lanciego'],
   chem: {da: [7.0, '7.0 pmol/g'], ach: {tier: 'Middle', label: 'Middle · FEOBV uptake ratio 3.51 (Okkels Table 1)'}},
   burn: 21.9, burnT: '21.9 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: '21.9', burnRef: ['heiss'],
   spec: 'D₂ binding density averaged 7.0 pmol/g, less than half the value in the nearby caudate and putamen.', specR: ['kessler'],
   adhd: ['none', 'No significant volume difference was detected in 3,122 participants (p = 0.95).', ['hoog17']],
   off: ['People', 'One person with damage extending into the inner pallidal segments on both sides became rigid, silent and still. Cingulate pathways may have been affected.', ['mega']],
   links: [['Globus pallidus in the atlas', '/brain/#/brain/pallidum']]},

  {id: 'stn', name: 'Subthalamic nucleus', part: 'Emergency stop', fam: 'action', mesh: ['n:stn'], ex: [26, -16, -22],
   job: 'Takes a fast signal from the cortex and helps pause an action that is about to go.',
   chem: {},
   burn: 25.2, burnT: '25.2 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: '25.2', burnRef: ['heiss'],
   spec: 'This nucleus sends excitatory glutamate signals to pallidal targets.', specR: ['smithp', 'nambu00'],
   adhd: ['quiet', 'This structure was outside the seven regions compared in the ENIGMA volume study.', ['hoog17']],
   off: ['People', 'Hemiballism involves involuntary flinging movements on one side of the body. A review found direct damage to this nucleus in only a minority of cases.', ['post']],
   links: [['Subthalamic nucleus in the atlas', '/brain/#/brain/stn']]},

  {id: 'thalamus', name: 'Thalamus', part: 'Main router', fam: 'supply', mesh: ['thalamus'], ex: [14, -14, 30],
   job: 'Passes signals between the senses, the deep brain and the cortex, and helps set how awake you are.',
   chem: {da: [.96, '0.96 pmol/g (dorsomedial; range 0.72–1.0)'], ht: [2.72, '2.72 BP (pulvinar)'], na: [.54, '0.54 BP'], ach: {label: 'Varies by subregion (Okkels)'}, gaba: [330, '330 pmol/g']},
   burn: 36.6, burnT: '36.6 µmol/100 g/min · medial thalamic nucleus (Heiss Table 1, per 100 g)', burnList: 'Medial thalamic nucleus 36.6', burnRef: ['heiss'],
   spec: 'Noradrenaline transporter binding potential averaged 0.54 here and 0.35 in the locus coeruleus. Limited scan resolution can underestimate the smaller structure.', specR: ['arakawa'],
   adhd: ['none', 'No significant volume difference was detected in 2,647 participants (p = 0.39).', ['hoog17']],
   off: ['People', 'Twelve patients selected for extreme sleepiness after paramedian thalamic strokes slept or dozed from 10 to over 20 hours a day.', ['bass']],
   links: [['Thalamus in the atlas', '/brain/#/brain/thalamus'], ['Sleep, circadian timing and arousal', '/science/process-atlas/f21/']]},

  {id: 'hippocampus', name: 'Hippocampus', part: 'Memory writer', fam: 'drive', mesh: ['hippocampus'], ex: [30, -30, -18],
   job: 'Binds people, places and times into a new memory.',
   chem: {da: [.36, '0.36 pmol/g (anterior hippocampus)'], ach: 'Middle', gaba: [670, '670 pmol/g']},
   burn: 25.7, burnT: '25.7 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: '25.7', burnRef: ['heiss'],
   spec: 'In one study, resting glucose use per gram averaged about 23% below the cerebral cortex mean.', specR: ['heiss'],
   adhd: ['size', 'Very slightly smaller on average (d = −0.11). Not significant in adults.', ['hoog17']],
   off: ['People', 'After surgery involving parts of both hippocampi and nearby tissue, H.M. had severe difficulty remembering new events.', ['scov']],
   links: [['Hippocampus in the atlas', '/brain/#/brain/hippocampus'], ['Memory, time and awareness', '/guide/static/understand/memory-time-awareness/']]},

  {id: 'amygdala', name: 'Amygdala', part: 'Priority flag', fam: 'drive', mesh: ['amygdala'], ex: [28, 16, -30],
   job: 'Learns which events matter, threats included.',
   chem: {da: [.87, '0.87 pmol/g'], ht: [1.43, '1.43 BP'], ach: 'Middle', gaba: [510, '510 pmol/g']},
   burn: 22.2, burnT: '22.2 µmol/100 g/min (Heiss Table 1, per 100 g)', burnList: '22.2', burnRef: ['heiss'],
   spec: 'Resting glucose use was among the lower estimates. In a separate study, serotonin transporter binding potential was about three times the frontal value.', specR: ['heiss', 'nye'],
   adhd: ['size', 'Among the seven regions in this study, the amygdala showed the largest average volume difference (d = −0.19). Assuming equal spread and bell-shaped distributions gives about 92% overlap.', ['hoog17']],
   off: ['People', 'SM had damage to both amygdalae. She reported little or no fear around snakes or in a haunted house, but a laboratory carbon dioxide challenge triggered fear and panic.', ['fein', 'feinco2']],
   links: [['Amygdala in the atlas', '/brain/#/brain/amygdala']]},

  {id: 'hypothalamus', name: 'Hypothalamus', part: 'Power and thermostat', fam: 'drive', mesh: ['n:hypothalamus'], ex: [8, 22, -36],
   job: 'Runs temperature, hunger, thirst, daily rhythm and hormone release.',
   chem: {da: [1.8, '1.8 pmol/g'], ht: [3.46, '3.46 BP'], ach: 'Middle'},
   burn: null,
   spec: 'In one PET analysis, serotonin transporter binding potential was nearly eight times the frontal value.', specR: ['nye'],
   adhd: ['chemistry', 'A PET study found lower D₂/D₃ receptor availability near the left hypothalamus in adults with ADHD. This preliminary finding needs replication.', ['volkow']],
   off: ['People', 'At autopsy, four people with narcolepsy had 85–95% fewer detectable hypocretin neurons than controls. Counts of one neighbouring cell type were similar.', ['than']],
   links: [['Hypothalamus in the atlas', '/brain/#/brain/hypothalamus'], ['Histamine and orexin arousal', '/science/process-atlas/f30/']]},

  {id: 'nigra', name: 'Substantia nigra and VTA', part: 'Dopamine supply', fam: 'supply', mesh: ['n:nigra'], ex: [18, -8, -40], makes: 'da',
   job: 'Dopamine cells in the substantia nigra pars compacta and ventral tegmental area reach different targets, including the striatum and parts of the cortex.',
   chem: {ach: {tier: 'Middle', label: 'Middle · substantia nigra (illustrative tier)'}},
   chemNote: 'Surrounding-region context (whole midbrain, not nigra/VTA-specific): serotonin transporter binding potential 3.60 BP (Nye Table 3).',
   burn: 22.8, burnT: '22.8 µmol/100 g/min · substantia nigra only (Heiss Table 1, per 100 g)', burnList: 'Substantia nigra only 22.8', burnRef: ['heiss'],
   spec: 'The substantia nigra averaged 22.8 µmol of glucose per 100 g per minute, close to the amygdala’s 22.2. This reading does not cover the VTA.', specR: ['heiss'],
   adhd: ['chemistry', 'One ADHD study found lower dopamine marker availability in the left midbrain. The scan did not separate these nuclei. In nine separate studies of the striatum, transporter findings varied with prior stimulant exposure.', ['volkow', 'fusar']],
   off: ['People', 'In Parkinson’s disease, researchers estimated about 45% loss of pigmented cells in the sampled substantia nigra over the first decade. The worst-affected zone averaged 91% loss across cases.', ['fearn']],
   links: [['Substantia nigra in the atlas', '/brain/#/brain/nigra'], ['Follow a dopamine signal', '/trace/'], ['Dopamine and noradrenaline projections', '/science/process-atlas/f09/']]},

  {id: 'raphe', name: 'Dorsal raphe', part: 'Serotonin supply', fam: 'supply', mesh: ['n:raphe'], ex: [0, -34, -34], makes: 'ht',
   job: 'Dorsal raphe serotonin cells reach many forebrain regions. The median raphe also contributes, particularly to the hippocampus in rodent studies.', jobR: ['ren19'],
   chem: {ht: [3.84, '3.84 BP'], ach: 'Middle'},
   burn: null,
   spec: 'In five people, serotonin transporter binding potential here averaged 8.7 times the frontal value and 9.4 times the occipital value.', specR: ['nye'],
   adhd: ['quiet', 'This structure was outside the seven regions compared in the ENIGMA volume study.', ['hoog17']],
   off: ['Turned down, not off', 'Researchers temporarily lowered tryptophan. Memory consolidation suffered. Mood fell only in participants with a family history of depression in these experiments. The manipulation affects more than the dorsal raphe.', ['riedel']],
   links: [['Midbrain in the atlas', '/brain/#/brain/midbrain'], ['Serotonin supply and transmission', '/science/process-atlas/f16/']]},

  {id: 'lc', name: 'Locus coeruleus', part: 'Noradrenaline supply', fam: 'supply', mesh: ['n:lc'], ex: [16, -32, -56], makes: 'na',
   job: 'Sends noradrenaline widely and helps regulate alertness and attention.',
   chem: {na: [.35, '0.35 BP'], ach: 'Middle'},
   chemNote: 'Surrounding-region context (whole pons, not locus coeruleus-specific): serotonin transporter 0.50 BP (Nye Table 3), GABA-A 160 pmol/g (Braestrup/Nørgaard).',
   burn: null,
   spec: 'In four older donors, estimated counts across both sides of the locus coeruleus region ranged from about 19,000 to 46,000 cells.', specR: ['german'],
   adhd: ['none', 'A PET study of 22 adults with ADHD and 22 controls found no significant group difference in noradrenaline transporter availability in a wider brainstem region containing this nucleus.', ['vanicek']],
   animalNote: 'In rats, atomoxetine roughly tripled extracellular noradrenaline and dopamine in prefrontal cortex. Striatal dopamine showed no significant change.', animalRef: ['bymaster'],
   off: ['Monkeys', 'In monkeys, brief bursts often accompanied focused performance. Higher sustained firing went with disengagement. Researchers proposed that this might favour exploration.', ['aston']],
   links: [['Pons in the atlas', '/brain/#/brain/pons'], ['How ADHD medicines act', '/guide/static/treatment/how-medicines-act/']]},

  {id: 'cerebellum', name: 'Cerebellum', part: 'Timing co-processor', fam: 'action', mesh: ['cerebellum'], ex: [0, -38, -40],
   job: 'Fine-tunes timing and balance, and learns from errors.',
   chem: {ht: {refRegion: true, label: 'Reference region (Nye)'}, ach: {label: 'Varies by subregion (Okkels)'}, gaba: [580, '580 pmol/g']},
   burn: 29.8, burnT: '29.8 µmol/100 g/min · cerebellar cortex (Heiss Table 1, per 100 g)', burnList: 'Cerebellar cortex 29.8', burnRef: ['heiss'],
   spec: 'One estimate puts about 69 of the human brain’s 86 billion neurons in the cerebellum. It accounts for about a tenth of brain mass. In one study, cerebellar cortex used less glucose per gram than cerebral cortex on average.', specR: ['hh', 'heiss'],
   adhd: ['size', 'Among the areas with the largest size differences in a 2007 review of older, smaller studies.', ['valera']],
   off: ['People', 'Of 20 patients, 18 showed executive difficulties. Among those tested, 16 of 19 struggled to switch tasks or responses and 11 of 16 had poor working memory.', ['schma']],
   links: [['Cerebellum in the atlas', '/brain/#/brain/cerebellum'], ['Understanding ataxia', '/guide/static/neurology/ataxia/']]}
];

/* wiring: [from, to, kind, label?, refs?]. loop = fast circuit wiring.
   W45 (accumbens -> pallidum) cut per science review; ventral pallidum callout shown in text on accumbens. */
const WIRES = [
  ...['striatum', 'accumbens', 'prefrontal', 'cingulate', 'amygdala', 'insula'].map(t => ['nigra', t, 'da']),
  ...['prefrontal', 'parietal', 'temporal', 'occipital', 'hippocampus', 'amygdala', 'hypothalamus', 'striatum', 'thalamus'].map(t => ['raphe', t, 'ht', t === 'hippocampus' ? 'median raphe also contributes (rodent studies)' : null, t === 'hippocampus' ? ['ren19'] : null]),
  ...['prefrontal', 'parietal', 'temporal', 'occipital', 'hippocampus', 'amygdala', 'thalamus', 'cerebellum', 'cingulate', 'hypothalamus'].map(t => ['lc', t, 'na']),
  ...[['prefrontal', 'striatum'], ['sensorimotor', 'striatum'], ['striatum', 'pallidum'],
      ['pallidum', 'thalamus', 'from internal pallidum', ['lanciego']],
      ['thalamus', 'prefrontal'], ['prefrontal', 'stn'], ['stn', 'pallidum'],
      ['cerebellum', 'thalamus', 'via deep cerebellar nuclei', ['asanuma']],
      ['thalamus', 'sensorimotor'],
      ['thalamus', 'occipital', 'lateral geniculate nucleus to primary visual cortex', ['schmid']],
      ['occipital', 'parietal'], ['occipital', 'temporal'], ['parietal', 'prefrontal'],
      ['temporal', 'hippocampus', 'Temporal association areas → medial temporal relays → hippocampus (indirect)', ['entorhinal']],
      ['hippocampus', 'accumbens'], ['amygdala', 'hypothalamus'],
      ['insula', 'cingulate', 'to anterior cingulate'],
      ['cingulate', 'accumbens', 'from anterior cingulate'],
      ['cingulate', 'lc', 'from anterior cingulate'],
      ['amygdala', 'insula']].map(([a, b, lbl, refs]) => [a, b, 'loop', lbl || null, refs || null])
];

/* simplified teaching model: [function, featured links (editorial), other links (editorial), note?, refs?] */
const JOBS = [
  ['Getting started', ['striatum', 'cingulate'], ['prefrontal', 'nigra', 'thalamus', 'pallidum']],
  ['Holding a plan', ['prefrontal'], ['thalamus', 'lc', 'cerebellum', 'parietal']],
  ['Choosing whether to work for a reward', ['accumbens'], ['nigra', 'cingulate', 'lc'], null, ['salam91']],
  ['Coordinating movement', ['sensorimotor', 'nigra', 'cerebellum'], ['striatum', 'pallidum', 'stn', 'thalamus'], null, ['manto']],
  ['Remembering new events', ['hippocampus'], ['raphe', 'temporal', 'thalamus']],
  ['Responding to some external threats', ['amygdala'], ['insula']],
  ['Seeing part of the visual field', ['occipital'], ['thalamus', 'parietal']],
  ['Finding the sounds of words', ['temporal'], ['prefrontal']],
  ['Noticing one side of space', ['parietal'], ['occipital', 'cerebellum']],
  ['Noticing your heartbeat', ['insula'], ['thalamus', 'hypothalamus'], 'The insula helps us notice internal signals. A person with extensive insula and anterior cingulate damage could still feel a stronger heartbeat.', ['critchley', 'khalsa']],
  ['Sustaining wakefulness', ['hypothalamus', 'thalamus'], ['lc'], 'The cited studies describe particular pathways and patient groups.', ['bass', 'than']]
];

const EVID = {
  size: ['Size difference', '#ff4a9e'], activity: ['Activity difference', '#ffb52e'], chemistry: ['Chemistry evidence', '#2fe0ff'],
  none: ['No significant difference detected', '#6dffc0'], quiet: ['Not covered here', '#5b5770']
};

const VOICEOVER_TRANSCRIPT = 'Welcome to the MJB Brain Console. Choose any of 19 brain regions to see what it helps us do. Most shapes come from brain templates. Five small structures are simplified and enlarged. Try four views. Components shows the parts. Heat compares resting glucose use. Chemistry shows markers measured in different studies. ADHD evidence compares groups. None of these views can tell you whether one person has ADHD. Pull the model apart to look inside, or unplug a part to explore its connections. Real functions depend on networks, and effects vary. Open a region’s sheet for studies, or choose List to explore by name.';

/* Site tree: taken from the live /navigation/ page, with the interactive guides folded in where they belong */
const SITE = '';
const TREE = [
  ['Start here', '#ffc44d', [['What is ADHD?', '/science/what-is-adhd/'], ['Connected guidebook', '/guide/'], ['Useful visual guides', '/support/visual-guides/'], ['Find useful resources', '/guide/static/about/adhd-resources/']]],
  ['ADHD and daily life', '#ff7a4d', [['Starting a task', '/support/quick-starts/'], ['Memory, time and awareness', '/guide/static/understand/memory-time-awareness/'], ['Fatigue and sleep', '/guide/static/understand/fatigue-sleep/'], ['Relatable examples', '/support/relatable-examples/'], ['When understanding is not enough', '/support/when-understanding-is-not-enough/']]],
  ['Brain and genetics', '#2fe0ff', [['Brain console', '#striatum'], ['Brain atlas (22 structures)', '/brain/'], ['Follow a dopamine signal', '/trace/'], ['Read the evidence', '/visual-guide/'], ['Remembering without a picture', '/visual-memory/'], ['Genetics library, 11 pages', '/science/genetics/'], ['Mechanisms and evidence, 7 pages', '/guide/static/evidence/'], ['Process atlas, 42 pages', '/science/process-atlas/']]],
  ['Neurological symptoms', '#9b86ff', [['Field guide to the nervous system', '/guide/static/neurology/field-guide/'], ['Movement, pain and sensation', '/guide/static/understand/pain-fatigue-movement/'], ["Parkinson's", '/guide/static/neurology/parkinsons/'], ['FND', '/guide/static/neurology/fnd/'], ['Hereditary spastic paraplegia', '/guide/static/neurology/hereditary-spastic-paraplegia/']]],
  ['Medication and treatment', '#ff4a9e', [['How ADHD medicines act', '/guide/static/treatment/how-medicines-act/'], ['What treatment trials show', '/guide/static/evidence/treatment-evidence/'], ['Restarting after a gap', '/guide/static/treatment/restarting-after-gap/'], ['Medications and supplements', '/compounds/']]],
  ['Getting care', '#6dffc0', [['No current prescriber', '/guide/static/care/no-prescriber/'], ['Transfers and Right to Choose', '/guide/static/care/transfer-handover/'], ['Prepare for an appointment', '/guide/static/tools/appointment-preparation/'], ['Get it in writing', '/support/when-help-doesnt-come/']]],
  ['Rights and accountability', '#b6f24a', [['What you can actually ask for', '/rights/overview/'], ['Who is responsible?', '/guide/static/accountability/accountability-system/'], ['UK care accountability', '/accountability/uk/']]],
  ['Evidence and resources', '#b9c4d6', [['Evidence map', '/sources/evidence-map/'], ['Verified numbers', '/sources/numbers/'], ['How evidence is handled', '/sources/method/'], ['Corrections log', '/guide/static/accountability/corrections/']]]
];
const ROUTE = [['What is ADHD?', '/science/what-is-adhd/', 0], ['Genetics: start here', '/science/genetics/', 2], ['The dopamine pathway', '/science/pathway/', 2], ['Brain console', '#striatum', 2], ['What you can actually ask for', '/rights/overview/', 6]];

const TIPS = [
  'One estimate puts about 69 of the human brain’s 86 billion neurons in the cerebellum.',
  'The putamen had the highest mean resting glucose use in one PET study. It tied with the back of the cingulate in another.',
  'In four older donors, estimated counts across both sides of the locus coeruleus region ranged from about 19,000 to 46,000 cells.',
  'The estimated overlap in amygdala volume between groups was substantial.',
  'SM had damage to both amygdalae. She reported little or no fear around snakes or in a haunted house, but a laboratory carbon dioxide challenge triggered fear and panic.'
];

const functionGuides = {"temporal":[["Following speech in noise","/research/functions/#listening"]],"prefrontal":[["Following speech in noise","/research/functions/#listening"]],"parietal":[["Shapes without mental pictures","/research/functions/#imagery"]],"occipital":[["Shapes without mental pictures","/research/functions/#imagery"]],"hippocampus":[["When a clue brings the answer back","/research/functions/#retrieval"]],"cingulate":[["Starting and sustaining effort","/research/functions/#effort"]],"sensorimotor":[["Starting and sustaining effort","/research/functions/#effort"]],"accumbens":[["Starting and sustaining effort","/research/functions/#effort"]],"pallidum":[["Starting and sustaining effort","/research/functions/#effort"]],"stn":[["Starting and sustaining effort","/research/functions/#effort"]],"cerebellum":[["Starting and sustaining effort","/research/functions/#effort"]],"insula":[["Noticing body signals","/research/functions/#body"]],"thalamus":[["Noticing body signals","/research/functions/#body"]],"hypothalamus":[["Noticing body signals","/research/functions/#body"]],"amygdala":[["Noticing body signals","/research/functions/#body"]],"lc":[["Noticing body signals","/research/functions/#body"]],"striatum":[["Two signals close together","/research/functions/#timing"]],"nigra":[["Two signals close together","/research/functions/#timing"]],"raphe":[["Two signals close together","/research/functions/#timing"]]};
