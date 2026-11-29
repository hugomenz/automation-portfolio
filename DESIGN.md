# Design of the Industrial Automation Lab

## Find a process

The German homepage starts with three operations that a buyer can recognise from their own work. An actual synthetic purchase order shows how a unit price is checked against the article master. The three main demos describe the task and one exception each. The seven other workflows use a compact list with the input on each row.

The navigation follows those destinations. Technical evidence lives below the demos and in a disclosure on each detail page.

## Review a case

Select a synthetic scenario, check its source, run the local rules and record a decision. The document and the result are adjacent on wide screens. On small screens, the source and result stack and the comparison keeps the same columns. The main demos use dedicated tables for the order price, service evidence and invoice checks. Cases with no attached file show their structured input and available references.

A hard stop blocks approval in both the interface and the engine. The responsible person can reject the case and add a note. The audit log records the reference, checks and decision. Duplicate and dependency simulations use a separate output so they do not overwrite the case or approval. Back and forward restore the selected scenario and its review within the current page session.

## Visual and accessibility system

The site follows the system colour preference. The dark theme uses neutral greys. Both themes use blue for actions and focus, and amber for reviews and blocks. The state above the work area names a hard stop explicitly. Evidence keeps its original colours.

System fonts carry most of the UI, with monospace reserved for identifiers and raw data. Rules, sample data and source references use native tables, definition lists and disclosure controls. Scenario selection uses native radios. Focus, contrast, touch targets and responsive reflow are part of the browser review.

## Implementation and boundaries

The Node build renders the navigation, catalogue, headings and default examples to static HTML. Each route has a canonical URL and structured metadata. The homepage needs no client JavaScript. Versioned asset URLs and WebP previews reduce initial transfer. The original evidence remains available separately.

The browser runs the deterministic engine with synthetic data and no external writes. The n8n exports and separate test-account evidence cover integrations. The lab has no customer validation or measured production outcomes.
