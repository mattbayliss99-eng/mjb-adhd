# MJB ADHD website • 21 December 2026

## Where the site builds

Netlify builds the public reader from the `webapp/` directory on `main`. The root `netlify.toml` selects that directory. The original `site/` tree is retained as history. Changes to the editorial queue alone cannot add pages to the reader.

- [Reader integration and checks, PR 13](https://github.com/mattbayliss99-eng/mjb-adhd/pull/13)
- [Visual guide layout and emblem sizing](https://github.com/mattbayliss99-eng/mjb-adhd/commit/df027c1c5c7ecd3ee8ff02b1708aa4abeed4ce13)
- [Production record](https://app.netlify.com/projects/mjb-adhd/deploys/6b28a8215ff81a7b229a0a3f)
- Previous production deploy before this update was `6aeeaac1d4643d273747019a`.

## Published routes

- [Search the 57 topics](https://mjb-adhd.org.uk/research/) across 22 regions, 18 mechanism briefings and 17 steps.
- [Brain atlas](https://mjb-adhd.org.uk/brain/) and [mechanism briefings](https://mjb-adhd.org.uk/research/#mechanisms)
- [Signal trace](https://mjb-adhd.org.uk/trace/)
- [Four visual evidence chapters](https://mjb-adhd.org.uk/visual-guide/)
- [Untimed visual memory activity](https://mjb-adhd.org.uk/visual-memory/)
- [Follow and contact](https://mjb-adhd.org.uk/contact) and [Reddit profile](https://www.reddit.com/user/MJB-ADHD/)
- [GEN-10](https://mjb-adhd.org.uk/science/genetics/gen-10/) includes the corrected confidence interval and country-specific median wording.

The approved art comes from commit `95086d57d0bdb65e7b3747e1ac7e4a8cbb02ca77`, with the approved square also replacing the old share mark. Keep the mobile home link and the desktop rail visible at their respective widths.

## Scope of the next integration

The current site combines the previous public reader with the standalone science modules. The complete Rev 3.2 offline package was unavailable for final extraction. Reconcile the 109-post collection and 372 WebPs, Signal Lab, compare, saved items, the map and the care-access tools against the live app before integrating the outstanding parts. Validate Medihacker r7.5 separately and retain its preview label. Compare the Striatum, MECH-17 and MECH-18 inline evidence treatments with the separate trace. Preserve public links and avoid duplicating the guides above.

Never upload the combined offline review file as a web page. The public reader must start without the internal workbook or any editorial endpoint. Verify that private, held and unreleased posts stay out of public assets and search indexes.

## Release checks

Use Node 22 from `webapp/`. Run `node scripts/check-mjb-release.mjs`, then `npm run build:netlify` in the configured build environment. Run `node scripts/check-hosted.mjs https://mjb-adhd.org.uk` against production or substitute the immutable Netlify preview origin for a candidate. Test the menu, brand link, search, topic changes, memory choices and four chapter layouts at small and large widths. Check the form markup without submitting a message.

## Social draft

A region on a brain map, a change at a synapse and an everyday difficulty are three different observations. What would it take to connect them? Explore the brain atlas, follow a dopamine signal and see what each experiment can tell us. https://mjb-adhd.org.uk/research/
