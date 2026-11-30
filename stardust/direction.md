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
