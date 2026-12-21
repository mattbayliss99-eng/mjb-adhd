# MJB-Q011 · What does it cost to stay ready?

**Review draft · 21 December 2026 · Awaiting approval**

**Placement.** Expand “Does a smaller signal save energy?” in [Q011](MJB-Q011-SYNAPTIC-TIMING.md). Cross-link from the packaging step of [The dopamine supply chain](https://mjb-adhd.org.uk/science/genetics/gen-03/). Keep the short answer and worked example visible together. Offer the spin chemistry and assay limits as optional deeper reading.

---

## How can two nerve endings give the same response but have different amounts left in reserve?

Imagine two nerve endings that release the same amount of chemical messenger on the first signal. One has spent much of its available energy just keeping its supply ready. The other has had little maintenance to do. A single successful response could hide that difference.

Three questions help separate the possibilities.

1. **How fast can a pump work while it is active?**
2. **How much of the time is it working?**
3. **How much of that work goes towards replacing losses?**

There is good experimental evidence that these quantities can vary separately. How much this explains about attention, fatigue or movement in any individual remains an open question.

### What a quiet nerve ending is doing

A synaptic vesicle is a tiny compartment that holds chemical messengers. An enzyme called V-ATPase uses energy from splitting ATP to move protons into the vesicle. This builds a difference in acidity and electrical potential across its membrane. In vesicles that store dopamine, the transporter VMAT2 uses that difference to bring dopamine inside as protons leave. Some protons also escape without useful loading. [VMAT transport review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11191364/)

A stable acidity reading can hide substantial traffic in both directions. In [cultured neurons, Pulido and Ryan (2021)](https://pubmed.ncbi.nlm.nih.gov/34860552/) found that replacing proton loss from resting vesicles could account for up to 44% of the energy used at resting nerve terminals in their preparation. That estimate concerns the terminals under those experimental conditions. It cannot be applied to an entire brain or to every dopamine terminal.

The distinction matters because vesicles differ. [Asmerian and colleagues (2026)](https://pubmed.ncbi.nlm.nih.gov/42490455/) compared vesicles carrying monoamines with those carrying glutamate. Their protein composition differed. In one experimental system, loss of a protein called SCAMP5 impaired recycling in one population while sparing the other.

### A pump can run at full speed and still deliver too little

[Kosmidis and colleagues (2022)](https://pubmed.ncbi.nlm.nih.gov/36418452/) recorded individual proton pumps in mammalian brain vesicles. They observed three modes lasting minutes at a time. A pump could transport protons, become inactive or allow protons to leak back. Within the ATP range they studied, the probability of pumping varied while the rate during active periods stayed similar.

In a [2026 follow-up](https://www.nature.com/articles/s41467-026-78028-4), the researchers could suppress acidification across a population of vesicles without slowing the transport rate of individual pumps while active. An average measurement alone could easily lead someone to blame a slow motor.

Calcium has a different job. A brief, local rise in calcium can trigger release from a prepared vesicle. Cells then restore low calcium levels using [pumps, exchange mechanisms and internal stores](https://pubmed.ncbi.nlm.nih.gov/22972962/). The energy bill includes restoring the conditions that make the next response possible. [Calcium and exocytosis](https://pubmed.ncbi.nlm.nih.gov/37615866/) · [Transport energetics](https://pmc.ncbi.nlm.nih.gov/articles/PMC2717298/)

**Emerging evidence.** A [2026 preprint by Møller and colleagues, figure 4](https://www.biorxiv.org/content/10.64898/2026.01.28.701947v1.full.pdf) reports delayed activation and extended active and inactive periods in human SERCA calcium pumps in isolated membranes. The researchers found evidence for leakage through the bacterial comparison pump. They found little evidence of a comparable route in the human pumps. The distinction is important. A shared pattern of switching does not imply a shared failure mechanism. A change lasting minutes could affect readiness across many signals. It cannot by itself explain the timing of a particular millisecond release event.

### A worked example with the same useful output

These invented numbers illustrate a limit. Assume a maximum of 100 units of proton movement per interval, a fixed cost per unit pumped, and no change in the stored gradient over the interval. The only outward flows in the example are useful exchange and leakage.

| Proton movement per interval | Lower leak | Higher leak |
| --- | ---: | ---: |
| Used for messenger loading | 40 | 40 |
| Lost to leakage | 10 | 40 |
| Total to pump back | 50 | 80 |
| Unused pumping capacity | 50 | 20 |

Both systems pay for the same 40 units of useful exchange. The higher-leak system has to pump 60% more in total. If useful demand rises to 70 and leak stays fixed, one system needs 80 units and the other needs 110. The second exceeds its capacity by 10. It could temporarily draw down a stored gradient. It could not sustain that balance indefinitely.

Real leakage depends on the gradient, and the cost of pumping changes with conditions. This example predicts neither a biological percentage nor a symptom. It shows why measuring the cost of equal performance can reveal something a one-off performance score misses.

### Where electron spin enters the question

Electron transfer can change the chemistry that makes proton movement possible. An example is [cytochrome c oxidase](https://pmc.ncbi.nlm.nih.gov/articles/PMC9499568/), where electron transfer is coupled to movement of protons in mitochondrial respiration. The inner mitochondrial membrane and the vesicle membrane maintain separate gradients. ATP production and consumption connect their energy budgets.

Spin is a quantum property. When an electron changes its spin projection, it remains a spin-½ particle. Several electrons in a metal centre can collectively occupy different spin states, depending on the chemical surroundings. That is a different phenomenon from an enzyme spending time in active or inactive configurations. [Hydrogen spin basics](https://www.feynmanlectures.caltech.edu/III_12.html) · [Iron in cytochrome P450 enzymes](https://www.jstage.jst.go.jp/article/biophysico/19/0/19_e190021/_html/-char/en)

A useful counterexample comes from drug metabolism. [Wei, Locuson and Tracy (2007)](https://pubmed.ncbi.nlm.nih.gov/17686967/) compared three forms of the enzyme CYP2C9 using one substrate, S-naproxen. The reference enzyme and the .2 form showed similar shifts towards high-spin iron, yet the .2 form converted less of the reaction input into the intended product. The .3 form showed a smaller spin shift and still poorer coupling. Measuring spin alone would have missed one of those losses. The result concerns a specific laboratory reaction.

A closer example for dopamine synthesis involves the iron in tyrosine hydroxylase. [Spectroscopy and reaction measurements](https://pubmed.ncbi.nlm.nih.gov/19489646/) showed how the arrangement of molecules around that iron influenced oxygen activation. An experimentally altered enzyme could undergo a similar change in coordination yet fail to produce the reactive iron intermediate used to make L-DOPA. Coordination describes what binds to the metal. It is distinct from spin.

### What would distinguish the explanations?

**Research proposal.** Compare preparations at the same initial messenger output. Measure how much ATP they consume, how often pumps are active, how rapidly the gradient decays when pumping stops, and how quickly vesicles refill after repeated demand. Check acidity and voltage separately. A normal rate during active periods would weaken a simple slow-pump explanation. Rapid loss of a matched gradient would move leakage up the list, although it would still be necessary to establish the route of that loss.

A spin hypothesis needs an additional result. A measured change in a specified spin state would have to predict product yield beyond what substrate availability, acidity, voltage, enzyme amount and molecular geometry already explain. A [creatine kinase study](https://pubmed.ncbi.nlm.nih.gov/22198842/) failed to reproduce a claimed large effect of magnesium nuclear spin on ATP generation. That negative result limits generalisation across enzymes.

The question worth carrying forward is whether the same useful performance leaves less capacity for the next demand. A DNA sequence, a medication response or the experience of fatigue alone cannot identify which of these processes limits signalling.

---

**Editorial review.** General mechanistic research only. No individual results. The calcium comparison is a preprint. Keep the examples separate from explanations of ADHD or treatment advice. Check mobile table wrapping, internal links and references at integration.

**Social draft.** Two nerve endings could deliver the same first signal and spend very different amounts of energy staying ready. What can individual proton pumps tell us about the cost of the next signal?
