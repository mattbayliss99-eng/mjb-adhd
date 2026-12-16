# Reading the evidence • MJB visual guide

**Review draft, 16 December 2026.** Open index.html locally and select a chapter. Keep this folder together. The diagrams, data and styles load locally. Only the references require internet access. The guide includes no personal medical records or tracking.

## Where the pieces fit

Use these as sections within the existing science pages. A separate main menu entry would duplicate the reader’s route.

| Reader’s question | Insert after review | Reusable material |
|---|---|---|
| Why do region and gene counts differ? | In the genetics article alongside the existing 2023 explanation and V05. Keep the original year and the 76-gene result in context. | #genes · neighbourhood.svg · count chart |
| What can change between storage and reception? | Before the storage question in Open research questions, Q2, and as a link from the process atlas. | #release · dopamine-terminal.svg · four selectable explanations |
| Why look at the opening milliseconds? | With the Signal Grid methods and a link at Q2. | #timing · all.svg · early.svg · traces.csv · counts.csv |
| Can a task score hide changes over time? | With the discussion of compensatory effort and measurement. Link from Q5 as a measurement example. | #attention · total.svg · halves.svg |

Relevant source pages on main are guidebook/content/pages/32-genetics.md and guidebook/content/pages/37-open-questions.md. The related evidence note is content-queue/next-upload-batch/neural-gating-signal-fidelity-evidence-note-2026-10-17.md.

For the React release, check RT-science-genetics, RT-science-genetics-gen-12, RT-science-pathway and RT-science-process-atlas-f31 before attaching components. Keep imported source and generated routes intact. Use the host reader’s theme, reading width, font and accessibility settings. Port individual figures and disclosure controls into the existing article component. The prototype’s page styles, navigation script and hash links are for the standalone review only.

## Reuse the reading pattern

1. Start with a question readers can answer from the picture. Define a new term where it first appears.
2. Let a single action change the view. Put the numbers, text alternative and one interpretation beside the graphic.
3. Let readers open the methods and a competing explanation. Label the type of evidence where the reader first sees it.
4. Keep the plain text, links and print path available without interaction. Preserve the distinction between a biological mechanism, a model and a person’s diagnosis.

## Evidence and review checks

- Genetics uses the 2023 diagnosis analysis and the 2025 combined analysis. The latter reuses earlier diagnosis data. The combined paper’s follow-up analyses and Supplementary Tables 15–17 explain the mapping counts. See [the article](https://doi.org/10.1038/s41588-025-02295-y) and [page 5 of the open copy](https://pure.amsterdamumc.nl/ws/portalfiles/portal/156871289/Genome-wide-association-meta-analysis-of-childhood-adhd-symptoms-and-diagnosis-identifies-new-loci-and-potential-effecto.pdf#page=5). ANO8 is a separate rare-variant association. Keep it outside the shared-locus counts.
- The synapse diagram is an original schematic. It combines a fast mouse striatal dopamine finding with a broader review of transmission. The four labels are ways to examine a signal. The paths can overlap.
- The timing figures use an exploratory, deterministic modification of the MJB Synaptic Signal Grid with saturable clearance. Run python3 make_traces.py in a copy of this folder to regenerate traces.csv and the pair measurements using the standard library. The plotted full view stops at 400 ms. The file covers 0–900 ms. Exposure values use their labelled millisecond. Receiver values describe the end of the corresponding 1 ms update. The early sum covers indices 0 through 24. Vertical jumps show deposits, and connecting lines aid reading between samples.
- counts.csv summarises the separate grid search. Columns after targets count target rows that admit a different cargo value under each cumulative panel. “Levels” gives settings per control, six controls in all. Targets have a receiver peak near 80% of the reference, within the indicated percentage of the reference. Each measure must match to the indicated percentage of its own reference, except peak time in ms. Alternatives can change the uptake half-saturation between 0.6, 1.8 and 5.4. Decay is fitted from 150 to 400 ms after onset at two input levels. These are counts of synthetic matches. Keep the separate reproducibility package with the research review before publishing the wider grid results.
- The fourth example uses invented scores. The studies linked on that page provide real-world context. Avoid assigning either example to a clinical group.
- Accessibility checks should include page widths from 320 px, keyboard focus, non-colour distinctions, chart captions, print, no JavaScript and screen reader checks on the host site. Test the real release theme and navigation during integration.

No deployment, publication, or changes to the live routes are part of this draft.
