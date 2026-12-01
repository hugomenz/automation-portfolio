# Dr. Unslopovich's diagnosis — automation homepage

Verdict: The public site explains its safeguards before a new visitor can tell which workflows Hugo built.

Stack: static HTML/CSS and a Node build; public website.

Reviewed: public homepage and the unpublished redesign in PR #7, both in a running browser at the available desktop viewport. The top tasks were to identify Hugo's work and open a concrete demo. The order-price deep link was opened from the local redesign.

Score (scoped expert inspection): public 18/24, outpatient; revised 21/24, discharged. Task path 2→4 · Truth 4→4 · Native fit 3→3 · States 3→3 · Access 3→3 · Specificity 3→4. These are inspection scores, not user-test results.

Performance: not profiled in this change. PR #7 has a separate local performance comparison; no speed claim is made here.

## Noticeable

- The public home spends its first screen on technology, badges and broad claims before a visitor reaches a case. PR #7 already replaces that structure with a real order example and direct case links. Preserve that change.
- The PR #7 hero still described the domain without saying what Hugo had built. The revised introduction says he built ten demos and identifies three cases to try, while keeping synthetic-data and no-customer boundaries visible.
- The three PR #7 case rows needed several sentences each. The revised copy states the input, check and exception in fewer words. The linked case pages use the same summaries.

## Worth keeping

- The order document, 221 € versus 240.50 € comparison, and price-case link show a real synthetic example immediately.
- Native links, direct routes, human approval states and technical disclosures remain intact.
- Neutral dark mode and status colours in PR #7 are more appropriate to the engineering evidence than the public homepage's decorative palette.

## Verification

- `npm run check`: 289/289 checks passed, 10 direct routes built.
- `unslop-anything` detector: 10 scoped source files scanned, zero findings. This is a code-only check.
- Local browser: homepage text and title rendered; the price-case link opened the intended `/lab/customer-order-intake/?fall=price-deviation` route and selected the price-deviation case.
- No navigation structure, business logic, analytics or dependencies changed.

## Not checked

- This follow-up could not override the in-app browser viewport, so it did not repeat PR #7's mobile, 200% zoom or contrast checks. No screen-reader or field-performance result is claimed.
- The revised copy is in an unpublished branch. The current public homepage still shows the old version.
