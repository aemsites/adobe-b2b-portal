<!-- stardust:provenance writtenBy=prototype/shape page=index pageUrl=https://b2b.aem.now/ read=current/pages/index.json,DESIGN.md,DESIGN.json,direction.md consumedBy=impeccable:craft -->
---
slug: index
url: https://b2b.aem.now/
register: product
surprise: low
---
# Page shape: seller-readiness root

## Scope and visitor mode
Signed-out landing page. Persuade mode: show the relevance of the portal and lead to sign-in. No production changes.

## Sections
1. **Header:** captured-source lineage: `current/pages/index.html#header`. Authentic Adobe mark and “Adobe Field Enablement Portal”, a plain “Explore the portal” anchor, and the captured “Sign in” action. No sticky nav or hamburger needed.
2. **Hero:** direction-authorized new; clearer seller-task hierarchy replaces unfinished source hero and placeholder paragraph. Left: “Be ready for your next customer conversation.” Supporting copy: “Sales plays, account insights and conversation preparation. A focused starting point for Adobe sellers.” Primary action: “Sign in to your portal”, using the captured sign-in destination. Secondary text link: “Explore what's inside”. Right: plum typographic preparation panel, “Make your next move count.” with three anchor rows: “Find your starting point”, “Make it relevant”, “Prepare your conversation”.
3. **Readiness paths:** direction-authorized new; resource discovery is authorized by the approved plan, supported by PROJECT.md's field-readiness context. Heading: “What are you preparing for?” Three unboxed, ruled rows with native disclosures. “Learn the sales play” / “Find the story, positioning and resources for your next conversation.” “Understand the account” / “Start with the account and report finder to put the discussion in context.” “Prepare with FluffyJaws” / “Use FluffyJaws to explore a question before your customer conversation.” Each disclosure contains one sign-in link; no claim that live resources were captured.
4. **Footer:** captured-source lineage: legal links from `current/pages/index.json#ctas`. Proposed noninteractive note: “Landing-page concept · proposed copy”. Retain Adobe copyright from source.

## Layout strategy
1200px content + 24px desktop exterior gutters, rather than the captured accidental 778px column. At 1000px, hero becomes asymmetric two-column: larger headline left, plum preparation panel right. Mobile uses edge-to-edge squared panels and internal text padding. Main substrate is the captured light neutral; one plum panel is the focus exception. No section-card grid.

## Composition delta
The source is one half-width plum column containing an empty media field, placeholder sentence and QR teaser. The proposal is a full-width task-led two-column first viewport followed by an open typographic disclosure list. This changes hierarchy, content grouping, action routing and the use of media; not merely tokens.

## Key states
Signed-out default only. Native disclosures: closed/open; keyboard focus; hover. No loading, data, account or progress states because this proposal has no backend.

## Interaction model
Sign-in links use `https://b2b.aem.now/login?redirect=%2F`. Explore links scroll to the readiness section. Preparation-panel links open the corresponding native disclosure by targeting its ID. No new app routes or fake buttons.

## Data attributes
Every header, main section and footer declares `data-section`, `data-intent`, `data-layout`. Readiness section declares `data-interactive="accordion"`. One H1, section H2, task H3 inside native summary.

## Source and voice audit
- capturedSourceLineage: header and legal footer from source; hero and readiness paths direction-authorized new, using user purpose and PROJECT.md.
- antiTemplatePass: considered a centered video hero, a tiled dashboard and a task-led split with an open resource list. Chosen: task-led split and open list; no simulated personal state and no card grid.
- substrateTransitions: neutral default; one plum preparation-panel exception to separate action planning from the sign-in explanation.
- signatureElements: authentic Adobe mark, Adobe Clean and red action retained. No working source hero motion was observed.
- voiceClassification: brand name, Sign in, legal labels captured-verbatim; all other visible product copy direction-authorized rewrite, pending confirmation below.
- reflexRejectAudit: primary and body Adobe Clean pinned; Arial fallback not a creative choice.

## Unsourced content
No statistics, testimonials, personal data or fabricated catalogue entries. New copy is explicitly proposed and requires user confirmation before rendering. The source placeholder, broken media field and QR teaser are intentionally not inherited.

## Direction contract
THESIS: A seller-preparation threshold, not a customer report or a pretend signed-in dashboard.
OWN-WORLD: Captured Adobe Clean, red action, warm-neutral ground and a single plum preparation panel; flat rules instead of cards.
STORY: Recognize the seller task, understand the three entry points, sign in.
FIRST VIEWPORT: Brand header, left-aligned 72px seller headline with one red action, narrower plum task panel. Mobile stacks without changing reading order.
FORM: Task-led split and open disclosure list; seed: none (pinned), “retain Adobe branding” and “task-focused seller-readiness landing page”.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Confirmation
User confirmed: “Approve and build the prototype”, acknowledging the public source is unfinished.
