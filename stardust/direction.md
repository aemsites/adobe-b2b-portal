<!-- stardust:provenance writer=stardust (master, freeform intent) input="make this portal page (not header / footer) look more compelling and modern" synthesized=direction,plan,deviation read=PROJECT.md,drafts/fieldreadiness/index.html,blocks/{hero,fluffyjaws,checklist,link-cards,recent-accounts} date=2026-05 -->
# Direction — /adobe/portal (Field Readiness home)

**Intent (user):** "make this portal page (not header / footer) look more compelling and modern".
Autopilot: no clarifying questions; assumptions named below.

## Restated on stardust axes
- **Energy:** up — a dark, glowing hero stage; staged section entrance.
- **Richness / depth:** up — glass tiles, gradient borders, accent cycling, hover lift.
- **Hierarchy:** clearer — hero → AI composer + first-week checklist (bento pair) → sales plays → accounts + tools (bento pair).
- **Brand:** kept — Adobe red `#e60000` stays the only primary accent; magenta/orange appear only as secondary glow/accents. Adobe Clean type unchanged.
- **Density:** slightly up on desktop (12-col bento), unchanged on mobile.
- **IA / content:** verbatim — no authored content or block contract changed.
- **Out of scope:** header, footer, What's new dialog.

## Plan executed (impeccable craft applied inline)
1. `layout` — 12-col bento grid in `styles/portal.css`, loaded by the hero block.
2. `bolder` / `colorize` — hero stage, gradient name, solid-red primary tile.
3. `delight` / `animate` — section rise-in, hero glow drift, card hover; reduced-motion respected.
4. `polish` — custom checkboxes, composer, chips, empty state, accent cards; light + dark.
5. `adapt` — validated at 1440 / 768 / 390, both color schemes.

## Named assumptions
- Live `/adobe/portal` is behind the staff CUG (401, no token); its content is assumed to match `drafts/fieldreadiness/index.html` (same blocks).

## Named deviation
- **Replaces:** `extract` → `direct` → `prototype` → `deploy`.
- **Why:** source page is CUG-protected (401) so it can't be crawled, and the target is the existing EDS project itself — the redesign is a CSS/JS change to five existing blocks, not a new site.
- **Instead:** blocks edited in place; validated by rendering the draft page with Playwright (`stardust/.work/pw/shot.mjs`, run-only), screenshots in `stardust/validation/portal/`.

## Active root-page proposal — 2026-12-07
<!-- stardust:provenance writer=direct input="Accessible source: b2b.aem.now; Landing-page purpose: Adobe seller-readiness portal" read=current/pages/index.json,current/_brand-extraction.json,PROJECT.md synthesized=root-only-direction -->

The user selected a redesigned landing-page prototype of `https://b2b.aem.now/` and approved: capture only the root, retain Adobe branding, clarify hierarchy and resource discovery, deliver a standalone HTML preview, and leave the existing `/adobe/portal` design and production blocks unchanged. This appends a separately scoped direction; it does not replace the earlier portal direction or stale its approved page.

### Movements and assumptions
Product register; serious/helpful tone fixed; restrained expression fixed; stronger hierarchy; balanced density; reimagined root IA. Single page and single proposal. No migration or deployment.

Brand-faithful Mode A with thin content signal: Adobe Clean and red/plum/neutral colors are measured, but the live root contains no visible headings and says “We need content here immediately.” The full source is rendered, not blocked; no additional brand discovery is necessary for this one-page concept.

### Pages in scope content
Only `/`. The complete proposed replacement copy and section order are in `prototypes/index-shape.md`. That copy is explicitly proposed, not captured. The user confirmed “Approve and build the prototype” after seeing the proposed headline, preparation panel, sign-in action and three readiness paths. The sales-play, account/report and FluffyJaws concepts come from PROJECT.md, not the public root. No invented proof, resource names, metrics, account identities or learning progress.

Retain authentic brand name and legal links. Replace the unfinished media/QR/empty-fragment teaser with the task-led landing composition once the brief is confirmed. No functioning hero animation was observed, so no signature motion is being flattened.

### Command sequence and constraints
`extract` captures one page; `direct` resolves a root-only system; `prototype` authors a shape brief; Impeccable `craft` composes that brief; `critique` and `audit` inspect it; `adapt` checks device behavior; `polish` resolves the final material issues. References: stardust impeccable-command-map and the installed Impeccable command registry.

Retain source Adobe Fonts hosted delivery, never redistribute font binaries. No cinematic motion, fake resource search, modal, or backend. Captured black/white and Arial fallback are explicit brand-inheritance inversions; no other anti-toolbox hits authorized.

### Approved native integration — 2026-12-07
The user approved the rendered concept: "nice. merge code and publish content". This supersedes the earlier prototype-only scope for the root, but does not expand the redesign to `/adobe/portal` or shared chrome.

The generic deploy skill targets vanilla `aem.js`, while this site uses `ak.js`. No framework is ported or edited: the existing columns block is reused, the `seller-landing` template scopes the visual skin, and `readiness-paths` preserves authored nodes with accessible button disclosures. The desktop headline is tightened from 72px to 64px; the approved copy, colors, split composition and sign-in destinations remain. The prototype-only footer note is not published.
