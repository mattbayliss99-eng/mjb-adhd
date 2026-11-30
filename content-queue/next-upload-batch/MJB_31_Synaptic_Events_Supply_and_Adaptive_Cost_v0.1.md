# Synaptic events under demand

**Dopamine supply, vesicle loading and the cost of compensation**

Matthew James Bayliss · MJB Synaptic Transmission Benchmark · Exploratory working paper v0.1 · 30 November 2026

## What a synaptic event can tell us

Two circuits can produce equally weak dopamine signals for different reasons. One terminal might have less dopamine available to load. Another might have adequate cytosolic dopamine and put less of it into vesicles. A third might load normally and release from fewer sites. A measurement of extracellular dopamine integrates several of these steps. A task score adds another layer because the circuit can alter how it uses the signal or recruit another route.

The question is whether we can design a simulation in which a known change produces a measurable signature, then ask whether that signature survives competing explanations. The worked example follows the dopamine signal that modulates a simplified striatal receiver. Its purpose is to generate testable comparisons for defined circuits and demands relevant to ADHD research. Prior work has compared computational predictions about dopamine and noradrenaline with reinforcement-learning and attention-task data in ADHD. Those studies illustrate how circuit predictions can be tested against behaviour. They do not measure individual synaptic faults. [Frank et al., 2007](https://pubmed.ncbi.nlm.nih.gov/17164816/)

## Define the event and its reference

For each arriving input, define release events, dopamine released per event, the concentration waveform in a target region, the receiver response and the action taken before a deadline. An event has measurable timing, including latency and jitter, as well as magnitude. Receiver function includes the ability to resolve closely spaced inputs, respond to a cue and withhold a response on a catch trial. Vesicle fusion and recycling, diffusion and clearance, receptor and intracellular signalling, and circuit action each occur on their own timescale. Striatal dopamine can act over local spatial domains whose exposure depends on release-site geometry and diffusion. [Liu et al., 2021](https://pubmed.ncbi.nlm.nih.gov/33837376/)

The USB analogy is useful at the interface. Axonal activity sets when the terminal is driven, release produces a chemical signal, and receptors and intracellular pathways determine how the receiving cell can use it. A dopamine waveform can change how a cell responds to its other inputs. Plasticity can change how it responds the next time. This is where the firmware analogy ends, since any persistent change depends on the state and history of the receiving cell. [Liu et al., 2021](https://pubmed.ncbi.nlm.nih.gov/33837376/)

The initial approximation sets a specified model reference at **1.00**:

```text
Expected fusions      = available release sites × probability of fusion per site
Cargo per fusion      = reference cargo × relative supply × relative loading
Expected total cargo  = expected fusions × cargo per fusion
```

Each multiplier expresses a ratio relative to the reference for the same preparation and protocol. A supply multiplier of 0.80 means a 20% lower model value. If loading is 0.90, the product is 0.72 and the modeled cargo per fusion is 28% lower at that reference. Ratios can exceed 1.00, and a bigger signal may decrease cue selectivity or merge nearby events. A single efficiency percentage obscures these trade-offs. Modest differences between sites or individuals belong in distributions or sensitivity analysis. The reference scale assigns no clinical threshold.

Here, supply means usable local cytosolic dopamine. It can depend on precursor availability, synthesis, reuptake and metabolism. Loading means effective vesicular packaging and retention and can depend on the proton electrochemical gradient and VMAT2. Cultured midbrain neurons released more dopamine per event following L-DOPA exposure. A separate VMAT2 overexpression experiment changed event size and detected event frequency. Those findings motivate separate variables and illustrate why a perturbation can affect more than one measurement. [Pothos et al., 1998](https://pubmed.ncbi.nlm.nih.gov/9592091/) · [Pothos et al., 2000](https://pubmed.ncbi.nlm.nih.gov/11007887/) · [VMAT2 transport study](https://pubmed.ncbi.nlm.nih.gov/38163846/)

## Three experiments in the prototype

The accompanying sandbox runs paired simulations with identical scheduled inputs and decision-noise draws. Across 40 trials, 32 contain a cue consisting of four pulses and eight are catch trials. Adjustable settings include supply, loading, release probability, pulse interval, extracellular clearance, receiver threshold and starting reserve. These examples use normalized, illustrative parameters. The HTML contains the equations, parameter values and source code and exports each run as a CSV.

| Comparison | What the prototype shows | What could test the explanation |
| --- | --- | --- |
| Equal product, fixed cargo | Supply 0.60 with loading 1.00 and supply 1.00 with loading 0.60 produce the same cargo trace, exposure and task output. | An independent estimate of cytosolic supply, vesicle uptake or prepulse vesicular content. More repetitions of the same output cannot break an algebraic tie. |
| Equal product, dynamic reserve | Both start at 0.600 cargo per fusion. With the specified depletion and loading-recovery equations, the first four-pulse averages are 0.555 and 0.582. | Hold the initial pulse output and triggering comparable, then test train and recovery predictions against competing nonlinear filling, clearance and release-site replenishment models. |
| Adaptive versus direct-only receiver | With identical transmitter release, the adaptive policy gets 20/32 on-time hits versus 3/32. Mean cost rises from 1.00 to 2.32 units per trial and false alarms rise from 0/8 to 2/8. | Measure matched-accuracy latency, errors and recovery, with task demands and compensatory routes perturbed separately. The simulation assigns costs to actions and does not estimate metabolic expenditure. |

The dynamic comparison assumes that release draws down a reserve and that supply and loading have distinct effects on recovery. Its divergence follows from those assumptions. A biological test would need to show that the proposed differences in supply and filling predict outcomes outside the protocol used to fit the model. Lowering gene expression or altering transporter function can also affect other parts of the chain, so a useful test measures the first divergence and checks whether correcting it selectively changes the downstream outcome.

The adaptive receiver chooses a direct or alternate route using only prior outcome feedback. It trades speed, accuracy and assigned cost within the task. This is a simple use of adjustable weights. Biological compensation might involve altered gain, recruitment or plasticity, with different timescales and mechanisms. Homeostatic synaptic scaling provides a precedent for compensation at excitatory synapses. Connecting such processes to a particular dopamine-modulated circuit would require additional evidence. [Turrigiano, 2008](https://pmc.ncbi.nlm.nih.gov/articles/PMC2834419/)

## What would make the inference stronger?

Test whether an observer can recover hidden parameters or mechanism classes using only plausible noisy measurements. Include intact terminals with altered inputs or downstream state, mixtures of faults, and unknown mechanisms. Compare an isolated pulse, trains with varying frequency and gaps, an independent fusion measure and a matched-exposure replay aimed at testing the receiver. In the supply/loading comparison, add independent measurements of local dopamine availability, vesicle gradient, content and discharge wherever practical. Keep model recovery and parameter recovery distinct. Allow an unresolved call when several mechanisms fit the observations. [Wilson and Collins, 2019](https://elifesciences.org/articles/49547)

Starting state is a separate test. Run identical input schedules from different reserves, then compare against a model with the same current inputs and no history-dependent state. A difference at the same current input is consistent with carryover in a fitted system. Its source could still be transmitter reserves, receiver adaptation, cumulative demands or another changing process. Moving to human task data requires independent clinical comparators, held-out prediction, and evidence linking the proposed intermediate to performance. The current example can identify what another experiment would need to measure.

*Project placement.* Exploratory companion to the lead specification v0.7 and the neural communication field guide v0.2. It extends the Four Dopamine Failure Routes notebook’s fixed-product comparison. The formal Stage 1 scoring protocol remains the reference for its independent test. The proposed website placement is an extension to the existing ADHD biology and dopamine-system guide, pending author review.

*Development disclosure.* ChatGPT assisted with drafting, source checking, simulation implementation and numerical checks. Working draft for author review.
