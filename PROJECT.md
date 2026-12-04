# Summit Portal — Personalized Performance Reports

## Overview

A personalized digital performance report delivered to Adobe Summit attendees who are AEM Sites customers. Each report presents site-specific metrics — traffic, performance scores, AI search visibility, and SEO health — in a polished, data-rich single-page format.

The current content is a **sample report for Nike**, used during development. In production, the same block system will generate unique reports for each Summit attendee's site.

- **Framework**: `ak.js` (Author Kit / Document Authoring)
- **Content source**: https://main--summit-portal--gabrielwalt.aem.page
- **Initial import**: Created via the [Slicc browser extension](https://github.com/ai-ecoverse/slicc)
- **Design**: Fully responsive (single 1000px breakpoint), dark mode support via `light-dark()` CSS, rich data visualizations (SVG charts, gauges, animated counters), smooth animations (typing effect, count-up numbers)

### Pages
- `/docs/sales-playbook` — **internal seller playbook**: how to read, present, and defend a Digital Opportunity Report so any seller can pitch a portal landing page. Staff-only, linked from the staff dashboard (`/adobe/dashboard`). Authored in DA from existing report blocks (`report-cards`, `table`, `report-callout`) plus the `copy-markdown` button and the `docs` theme block. Opens with a `docs` block that switches the page into the documentation theme (`blocks/docs/docs.css`). (`advanced-tabs` was deliberately avoided — its decorator hijacks every sibling `.section` in `main` as a tab panel, which breaks a long multi-section page.)

## Field Readiness portal (in progress)

Direction: turn the portal into an internal **field-readiness** site for Adobe sellers — (1) learn sales plays fast, (2) jump into **FluffyJaws** to prepare a sales discussion, (3) work with **accounts** (the existing `/accounts/<letter>/<slug>/` pages + `/data/account-list.json`, owned by another team — extend, don't replace), (4) **gamified learning** with first-login pages.

**Information architecture.** Nav: Home · Sales plays · Accounts · Learn · Tools. `/` Home (dashboard) · `/plays/<slug>` (one template per play, indexed into `/data/plays.json`) · `/accounts/…` (existing) · `/learn/` (welcome/first-login, paths, what's new, quizzes) · Tools (FluffyJaws etc.; don't use `/tools/` — that's the code folder for authoring tools). `/adobe/dashboard` (customer-picker) stays as the account/report finder. New top-level paths need staff-only CUG rows like `/adobe**`.

**Draft Home** — `drafts/fieldreadiness/index.html` (static full document) with its own nav fragment `drafts/fieldreadiness/nav.html`, selected via `<meta name="nav">`. Authored in DA at `/drafts/buergi/fieldreadiness/index` + `/nav` (page metadata `nav` = `/drafts/buergi/fieldreadiness/nav`). Preview locally with any static server (`python3 -m http.server 3150` → `/drafts/fieldreadiness/index.html`); `aem up` currently crashes in git worktrees on the `fsmonitor--daemon.ipc` socket.

New blocks (all localStorage-backed for now; move to a per-user worker store once learning progress must follow the user across devices):
- **hero** (was `fr-hero`; replaced the boilerplate image/video hero) — eyebrow, `<h1>` with optional `{name}` (first name via `scripts/utils/first-name.js`: `/auth/me` `firstName`, else first word of a real `name`, else a `first.last@` email; dropped when unknown), row 2 = quick-action links (first is primary; links to other sites open in a new tab).
- **Portal look (Brand Experiences Field Portal, `/adobe/portal`)** — matches the "Brand Experiences Field Portal – Sharing Kit" design. The hero block loads `styles/portal.css` and adds `body.portal-page` (`--portal-*` tokens via `light-dark()`). The section that holds the hero is the dark card (`#251522`, ring glow in `::before`) and also holds a **`fluffyjaws compact`** composer (rows `Label`, `Placeholder`, `Button`; chips without `[brackets]` open FluffyJaws directly). Desktop (≥1000px) `main` is a 2-column grid (`1.9fr 1fr`): hero card + **action-card** section left, **feature-card** section right spanning both rows, then the full-width "Browse resources" section with **resource-library** and the muted footer note (the paragraphs after the block). Below 1000px everything stacks edge to edge. Draft: `drafts/portal/index.html` (+ `nav.html`). DA backup of the previous page: `/drafts/buergi/portal-backup`. Earlier bento redesign record: `stardust/direction.md`.
- **action-card** — one row per card: optional icon-name cell (`scripts/utils/line-icons.js`, default `chart-column`) + content (bold title, description, link). The whole card is the link; the link label hides below 1000px.
- **feature-card** — kicker `<p>`(s) before the heading, heading, description, link. Optional picture = poster, otherwise a generated gradient poster; the play button and `.fc-link` use the first link.
- **resource-library** — the "Browse resources" catalog. Optional settings rows `Source` (sheet JSON), `Categories`, `Areas`, `Levels` (comma lists that fix the order), `Show` (default 4); then a header row starting with `Title` and one row per item (`Title, Category, Type, Area, Level, Sharing, Source, Status, Link, Description`), or the `Source` sheet with the same columns. Category tabs, a collapsible Portfolio area / Play level filter, "Show more", and a native `<dialog>` with details + "Open in {Source}" + "Browse related resources". Pulls the section `h2` into its head with a `role="status"` count; block id `#resources`. On `/adobe/portal` the items live in the DA sheet `/adobe/portal-resources` (edit at `https://da.live/sheet#/aemsites/adobe-b2b-portal/adobe/portal-resources`, then preview/publish it); the page block only keeps `Categories`, `Areas`, `Levels`, `Source`.
- **whats-new** — not a page block: the header mounts a gift button (actions section, before user-info) that opens a What's new dialog, modelled on Experience Workspace (adobe/da-nx `nx2/blocks/whatsnew`): topic list + red indicator left, scrolling cards right, close on Esc/backdrop; full-screen under 600px. Content = DA fragment `/fragments/whats-new` (override with `whats-new` metadata), one section per update, newest first: `### Title` (id = seen key), optional image or `.mp4` link, description. A section without a heading gives footer links (Release notes). Red dot while any heading id isn't in localStorage `fr-whats-new-seen`; all are marked seen when the dialog closes. No fragment → no button. Dialog JS/CSS load only when the header mounts it.
- **checklist** — rows of `link + desc`; a step completes when opened or ticked. Progress bar; state in `fr-checklist:<path>`.
- **link-cards** — rows `tag | title + desc + link`; whole card clickable via a stretched title link; external links open in a new tab.
- **fluffyjaws** — "Ask FluffyJaws" section (id `#fluffyjaws`, linked from the hero and checklist): prompt field + send button that opens FluffyJaws (Brand Experience HQ) in a **new tab** with `?prompt=` pre-filled (`encodeURIComponent`, so `%20` like the team's links; FluffyJaws can't be framed because of Adobe sign-in). Rows: `Link | URL` (default `https://fluffyjaws.adobe.com/fp/brand-experiences`), optional `Placeholder`, `Button`; every other row is `label | prompt` → a suggestion chip that fills the field and selects the first `[placeholder]`. Enter sends, Shift+Enter = newline. Future API integration: pass `"fluffyPackSlug": "brand-experiences"`; account report lookups work only in the FluffyJaws web app, not the API.
- **recent-accounts** — reads customer-picker's existing `cp-recent-accounts` (no new tracking); authored row = empty state + "All accounts" link. Only same-origin `/…` folders are rendered.

Header changes: `nav` metadata overrides the nav fragment path (`header` metadata can't — ak.js also uses it as the header block name); main-nav links without a mega-menu now navigate instead of being swallowed by `preventDefault`.

Open questions: account data beyond the existing pages (keep Salesforce as system of record); leaderboard/badges need privacy + works-council review (see Telemetry — emails are never sent to analytics).

### Advent calendar (`/adobe/advent-calendar`)

Festive December page: 24 doors, doors up to today open a dialog. Draft: `drafts/advent-calendar/index.html` (static full document, uses the Field Readiness nav; preview `python3 -m http.server` → `/drafts/advent-calendar/index.html`). DA page: `/adobe/advent-calendar`.
- **advent-calendar block** — DA table, two columns. Optional config rows `Year | 2026` (default: current year) and `Month | 12` (default December). Every other row is `day number | door content` (heading, text, image, links; bold/italic links become buttons). The first image also peeks out of an opened door; without one a holiday character (elf, gingerbread man, penguin, snowman, reindeer) sits behind it.
- **Unlocking:** a door opens when its date (`Year`/`Month`/day, local time) is today or earlier; locked doors show a lock, an "Opens in N days" hint and shake when clicked. `?advent-date=2026-12-24` overrides today for previewing.
- **Layout:** with exactly 24 doors they are shuffled (fixed order) with door 24 as a 2×2 feature and 6/13/19 wide, 1/17 tall → 8×4 on desktop (≥1000px), 4 columns ≥600px, 3 on mobile. Other door counts render in day order.
- **Look:** the section containing the block becomes a night-sky stage (red/magenta glow, stars, falling snow); default content in that section (eyebrow `<p>` before the `<h1>`, intro) is centered white text. Doors swing open in 3D from the left hinge with a confetti burst; today's door pulses gold. Status strip: opened count + progress bar + days to go.
- **Dialog:** native `<dialog>` with day number header, authored content (moved in, not cloned, so nested blocks keep their listeners), Previous/Next across unlocked doors, Esc/backdrop/close button. URL hash `#day-N` deep-links to an unlocked door. Bottom sheet under 600px.
- **Holiday characters** (`characters.js`, inline SVGs): every few seconds a character peeks over the top of a closed door (sometimes with a speech bubble) or out of an unlocked door that swings ajar; Rudolph pulls Santa's sleigh across the section every 20–30 s. Paused while the tab is hidden; disabled for `prefers-reduced-motion`.
- **State:** opened doors in localStorage `advent-calendar:<path>`. Locked door content is still in the HTML — don't put secrets behind future doors.
- Inside the dialog, use `div`s, never `header`/`footer` — global site header/footer styles leak onto them.

### Enablement: Brand Theft Auto (`/enablement/bta`)

Gamified sales-kickoff page migrated from `markszulc/portal` (DA `markszulc/portal/index`). Only the runtime code came across — no tests, prototype or boilerplate.
- **Blocks:** `bta-intro` (trailer, sign-in, three-round street game; fires `bta:enter`), `bta-skyline` (Three.js city), `bta-accounts`, `bta-objections`, `bta-header` (used as the page header via metadata `header: bta-header`). Portal blocks wait for `bta:enter` via `whenPortalReady()` in `scripts/bta/state.js`, which watches `data-block-status="loaded"` — ak.js doesn't set it, so `bta-intro`/`bta-header` call `markLoaded()` from `scripts/bta/config.js` (also holds `readBlockConfig`, ported from aem.js).
- **Shared code:** `scripts/bta/*`; Three.js r128 in `deps/three/` (eslint-ignored); default music `assets/bta/brandtheft-mix.mp3` (used when the authored Music link is `#`).
- **Template:** metadata `template: bta` → ak.js loads `templates/bta/bta.css` (tokens, Manrope / Source Sans 3 `@font-face`, `body.bta-template` layout).
- **DA content:** `/enablement/bta` (page), `/enablement/bta-nav` (header copy; override with `nav` metadata), `/enablement/data/bta.json` (multi-sheet game/account data — default for every block's `Data` row), `/enablement/bta.mp4`, poster `/enablement/.bta/bta-poster.jpg`.
- **No sign-in form, login gate:** the intro card shows just **Start** and **Skip to my portal** (always visible). `getSession()` in `scripts/bta/config.js` reads `/auth/me`: signed in → the first name comes from `firstNameOf()` (`scripts/utils/first-name.js`, same as the hero block); **Skip to my portal** opens the portal `/adobe/portal` (override with a `skip-link` row in the `bta-intro` block); 401 signed out → Start goes to `/auth/portal?redirect=<page>?bta=start` and the game resumes on return (`?bta=` is stripped), Skip goes to `/auth/portal?redirect=/portal`; no worker (aem.page, localhost, errors) → buttons work ungated. The welcome toast says "Hi there" when there's no name.
- **Exit button:** during the game a yellow (`#ffd36e`) **Exit to portal** link (label `Exit button`) sits next to Music and goes to the same `skip-link` target (`/adobe/portal`).
- **First name in the auth worker:** IMS ID tokens carry no name claims, so `handleCallback` (worker `src/oauth.js`) also calls IMS userinfo (`/ims/userinfo/v2`, or `OAUTH_USERINFO_URL`) for `given_name`/`name`; the session and `/auth/me` carry `firstName`. Best effort — login still works if userinfo fails. Existing sessions get it only after the next login.
- **Site root:** DA `/index` holds the same BTA page as `/enablement/bta` (template `bta`, header `bta-header`, nav `/enablement/bta-nav`), so `/` opens the BTA landing. The previous customer-portal home is backed up at `/drafts/buergi/index-customer-portal-backup`.
- **Access:** `/enablement**` needs a staff-only CUG row (like `/adobe**`) applied via the DA Protected Pages tool.
- Test: `?bta-test=1` gives deterministic 3D scenes; to skip the game in devtools, `document.dispatchEvent(new CustomEvent('bta:enter', { detail: { user: 'x' } }))`.

## Project Structure

```
├── blocks/                    # Block implementations (JS + CSS per block)
│   ├── header/                # Site header with nav, help icon, dark mode toggle
│   ├── footer/                # Site footer with copyright + legal links
│   ├── report-hero/           # Hero greeting with brand badge and decorative SVG
│   ├── report-stats/          # Metric cards with gauges and trend badges
│   ├── report-carousel/       # Tabbed carousel with SVG charts and findings
│   └── report-download/       # Download CTA with PDF card preview
├── content/                   # Authored content (served by AEM CLI)
│   ├── index.plain.html       # The report page
│   ├── nav.plain.html         # Header navigation content
│   └── footer.plain.html      # Footer content
├── img/                       # Static assets (SVGs, icons, logos)
├── styles/
│   └── styles.css             # Global styles with design tokens
├── scripts/
│   ├── ak.js                  # Core framework (NEVER MODIFY)
│   ├── scripts.js             # Page initialization
│   ├── lazy.js                # Post-LCP loading (footer, sidekick)
│   └── postlcp.js             # Header loading
```

## Blocks

### report-hero (insight variant)
Full-width red banner with a personalized greeting ("Hello, Erika!"), a site description, a brand badge linking to the customer's site (with favicon), and a site screenshot. Features a typing animation on the heading and a decorative SVG background. The screenshot is hidden on mobile.

### report-stats (dark variant)
A horizontal strip of four metric cards on a black background. Each card shows a KPI label, animated count-up value, a color-coded trend badge (positive/negative/critical/optimal), and a description. The performance score card includes an SVG semicircle speedometer; the red fill arc and needle are animated with geometry suited to a ≤180° sweep (selectors `.rs-gauge-fill` / `.rs-gauge-needle` when present). **Experiment:** `.report-stats.dark` pins light-theme colors (`color-scheme: light` + fixed values) so the hero KPI strip stays black with white type regardless of the page color theme toggle.

On insight/Cannes pages, the light **Search performance** block renders the shared `.rav-stats` strip (same markup and CSS as **report-ai-visibility**): sentence-case labels, large values, sublabel descriptions, and a bottom hairline — laid out in a **2×2 grid** (AI visibility keeps 3-across). Severity (`poor` / `good` / `warning`) tints the value only. The strip is a direct child of `.report-stats`; relocated “How to act” / data-source footers sit in a sibling `.rav-panels-outer` below. Summit pages keep the legacy `.rs-grid` card layout.

### report-carousel
A tabbed carousel with three persona views — Executive overview, Marketer insights, and IT/Engineering learnings. Each tab contains multiple slides with a "Top insight" callout and an SVG data visualization (column charts, line charts, donut charts, horizontal bars, stacked bars, big figures, metric strips, or recommendation lists). Includes dot navigation, prev/next arrows, and a slide counter. `bigfigure` accepts the documented single pipe-delimited row (`value | unit | label`) as well as the legacy three-`<p>` form — the renderer reads the pipe parts first so the documented form (what the DIH template emits) doesn't drop the unit/context. Slides use `min-height` (not a fixed `height`) so tall content like a 3-item `recommendationlist` grows to fit instead of clipping; on mobile the `.rc-slide-visual` 300px height cap applies only to SVG charts, not to text-content visuals (`recommendationlist`/`metricstrip`), which must grow.

### report-download
A split layout with a heading, description, and download CTA on the left, and an interactive PDF card preview on the right. The card has a red patterned background, the report title, and hover effects. Shows metadata (last updated date, page count). PDF title text is resolved from the block row markup (including nested links).

### report-ai-visibility
Summit “LLM visibility” / “Performance insights” experience: stat cards, platform coverage pills, side-by-side comparison panels with charts (horizontal bars, platform bars, score tables, big figures). Horizontal bars support count vs percent display (authoring flags `|percent` / `|count`, or inferred share-style totals), and can show platform favicons when labels match known brands. Gap, key insight, and CTA rows render below the panels; the CTA copies from the authored block cells. An empty shell section next to the block hosts the nested **report-scores** page-performance cards (no extra grid padding in that shell). `.rav-panels-outer` stacks its `.rav-panels` cards in a flex column (`gap: 8px`); a lone `.rav-panel` inside `.rav-panels` (e.g. Key findings) uses a full-width flex column on desktop instead of a centered half-track. On Cannes pages, the section-authored “How to act” **report-callout** and “Data source: …” line are relocated into each section’s primary widget footer (inside `.rav-panels-outer` for AI Visibility, Search performance, and Performance insights). Relocated `.report-callout` and `.default-content` footers inside `.rav-panels-outer` share `margin: 8px 0 0` (callouts override to `20px` top). `.default-content` lays out a 28×28px Semrush SVG (`.cannes-source-logo`, no wrapper) and source line in a flex row (`align-items: center`, `gap: 12px`); the SVG is a sibling of `.cannes-source`, not nested inside it, and the source line uses `line-height: 28px` so it vertically centers with the icon. Horizontal inset uses `--rpt-widget-inset` in `cobrand.css` for most widget footers; in the Performance insights empty shell (`.rav-empty-shell`), relocated footers stay edge-to-edge (`padding-inline: 0`) alongside nested **report-scores** cards. Relocation runs per-block during decoration and again via `relocateAllSectionFooters()` from `lazy.js` (`relocate-section-footer.js`).

### report-scores
Page performance cards (URL, score meter, metrics) used inside the AI visibility performance shell and elsewhere. Card grid and meters are scoped under `.report-scores`. The grid is `repeat(2, 1fr)` on desktop for multi-page reports; when a report has a single card (e.g. Cannes' one mobile-experience card) the Cannes scope collapses it to one column so it fills the shared column instead of sitting at half-width.

### report-callout
Icon + text insight bar (`.neutral` and `.cta` variants). Default `.rcl-bar` uses a subtle red-tinted background with no left accent border. The hero KPI strip (`.report-stats.dark > .rpt-widget-footer`) uses a transparent bar with `28px 32px` padding so it reads as inline copy below the dark stats row, not a card — other relocated section footers and CTAs keep their card treatment. The hero Brand Visibility teaser (`.section.rcl-pre-briefing`) uses `.rcl-bar--bv-hero` inside a minimal section shell. The closing `.cta` unwraps to `main > .rcl-bar.rcl-bar--bv-hero.rcl-closing-briefing`, inserted directly after the Performance insights section — no `.section` / `.block-content` / `.report-callout` wrappers. Both match Figma frame `4620:329386` — white `#fff` background + `#292929` copy on light theme, `#262626` background + white copy on dark; separate light/dark Adobe+Semrush lockups (`bv-hero-logo-light.svg` / `bv-hero-logo-dark.svg`) swap with the page theme toggle; decorative mark is Adobe red (`#EB1000`) in both themes. The decorator unwraps a sole wrapping `<p>` from the authored cell before placing the text inside `.rcl-text` — nesting a `<p>` inside `<p class="rcl-text">` is invalid HTML and the browser would split it, leaving `.rcl-text` empty (with `flex-grow:1`) and the real text in a stray sibling, breaking the bar layout. On insight pages, the hero-section `.cta` (Brand Visibility teaser) is relocated into its own `.section.rcl-pre-briefing` immediately above the "Your briefing" section; the closing `.cta` at the page bottom is left in place. Both BV banners get the **"Adobe Brand Visibility"** product name auto-hyperlinked to `https://business.adobe.com/products/brand-visibility.html` (wrapping any authored `<strong>`; idempotent — skipped if already linked). The decorator also appends a `Let's talk →` CTA (`a.rcl-cta`) **only when the authored copy has no link of its own AND the report has a recognized owner** — so an owned hero/pre-briefing teaser (which authors no CTA) gains one matching the closing banner, while the closing banner keeps its single authored CTA with no duplicate. The CTA email is owner-driven: `getBvCtaHref()` resolves the mailbox from the report's **`bv-cta-source`** (`adobe` → `eecannes@adobe.com`, `semrush` → `CannesVilla@Semrush.com`, in the `BV_CTA_EMAILS` map). **There is no default mailbox**: a report with no `bv-cta-source` (or an unrecognized value) shows **no email CTA at all** — `getBvCtaHref()` returns `null`, the hero CTA is not appended, and `retargetAuthoredCta()` *removes* the closing banner's authored mailto anchor entirely (e.g. Sydney Summit reports, which must not link to a Cannes mailbox). For an owned report, `retargetAuthoredCta()` instead rewrites the authored anchor to that owner's mailbox, so both banners show the same correct email. `getBvCtaSource()` reads `bv-cta-source` from the authored `metadata` block's **DOM cell** (present in the served HTML from the start) rather than the `<meta>` tag — the `metadata` block is the page's LAST section, so its meta tag isn't written until after the banners decorate; `getMetadata('bv-cta-source')` is only a fallback. Per-page metadata (not a client-side fetch of the central `/data/` sheet) is what reaches prospect viewers, since report pages are CUG-gated to the customer's own domain while `/data/**` is locked to adobe/semrush. To change a report's owner, set its `bv-cta-source` metadata; no code change. Both links render Adobe-red (`--rpt-red-dark`, falling back to `--color-adobe-red-dark`) in both themes.

### copy-markdown
A "Copy for AI" button that serializes the live page `main` to GitHub-flavored Markdown and writes it to the clipboard (with a `document.execCommand` fallback for non-secure contexts). `domToMarkdown(root)` (exported for tests) walks the DOM in document order — headings (`#`…), paragraphs, `ul`/`ol`, `table` (pipe tables with pipe-escaped cells), `.report-callout` (blockquote) — and recurses into containers, including `.advanced-tabs`, so hidden tab panels are still captured, while skipping `.copy-markdown`, `header`, and `footer`. Used on the internal Sales Playbook page (`/docs/sales-playbook`): one instance in the hero, one at the end. Button label comes from the authored cell (default "Copy for AI"); shows transient "Copied!" feedback for ~2s.

### docs
Zero-output theme + structure block for documentation pages. `init()` adds a `docs-page` class to `<body>`, removes the block, then (deferred to the `load` event so every later block has decorated first) runs whole-page transforms via `decoratePage()`:
- **Sticky table of contents** built from the page's section `<h2>`s, wrapped with the content in a `.docs-layout` two-column shell (`.docs-aside` + `.docs-content`). Scroll-spy (IntersectionObserver) highlights the current section; clicking smooth-scrolls. Below 1000px the TOC drops below the hero.
- **Source cards**: a provenance run (an `<h3>` followed by "How we extract it / How to frame it / Caveat" paragraphs) is restructured into a `.docs-source` card with labelled rows (the leading bold label is stripped from the prose and shown as a chip; the caveat row is tinted).
- **Monoline SVG icons**: emoji in `report-cards .rc-icon` are swapped for a consistent stroked-SVG family (keyed by the authored emoji); "Conditional" status pills get `.rc-tag-conditional` (red) while "Always" stays neutral.
- **Hero eyebrow**: a red "Internal sales playbook" eyebrow is inserted above the H1.

Its auto-loaded `docs.css` scopes **every** rule under `.docs-page`, so dropping the block onto a page restyles only that page: flat docs-style hero with hairline divider (not a card), a clear H1/H2/H3 type scale with section divider rules, 68ch prose cap, refined `report-cards` (2-up, equal-height, badges pinned to a shared baseline; `steps` rendered as a **connected vertical stepper** with a rail line), readable `table`s (fixed layout, uppercase headers, per-row hairlines), `report-callout` bars and `.docs-source` cards with a red left accent, and an outline "Copy for AI" button whose emoji is replaced with a masked SVG glyph. Light/dark aware via `light-dark()`; edge-to-edge with a 20px text gutter below 1000px. Authoring: place an empty `docs` block first on the page. The `copy-markdown` serializer skips `.docs-toc`/`nav` so the TOC isn't copied into the Markdown.

### metadata
Authored page-data block: each row becomes a `<meta>` tag (or sets `document.title` / `lang`), then the block removes itself. **Single-section reports** (e.g. insight reports) author every block — `report-hero`, `report-stats`, `report-carousel`, … plus `metadata` — inside **one** `main > div` section sharing one `.block-content`. So `init()` must NOT remove its `.section` unconditionally: it drops the `.metadata` element, then removes the `.block-content`/`.section` only when nothing else remains. Removing the section unconditionally wiped the entire report (the 18th Digitech regression after PR #73). `hidePageDataSections()` (run from `lazy.js`) is the broader cleanup for standalone page-data sections and is a no-op on single-section reports because the metadata element/markers are already gone by the lazy phase.

### header
Fetches nav content and renders the Adobe logo, site title ("Adobe Summit Portal"), a help icon button, and a dark mode toggle button (half-moon icon) on the right edge. Preference is persisted in localStorage. The actions section renders auth-aware user info from `/auth/me`: signed in → email + Sign out + My Portal; signed out → a **Sign in** link that carries `?redirect=<current path>` so re-auth returns the user to the page they were on. When the non-HttpOnly `signed_in` marker cookie is present but `/auth/me` is unauthenticated, the header shows a small **"Your session expired"** notice (`.user-session-expired`) instead of failing silently — distinguishing a lapsed session from a never-signed-in visitor.

### customer-picker
Staff-facing **accounts directory** on `/adobe/dashboard`, styled like aemsites/summit-portal. Source: the authored link if it ends in `query-index.json`, else **`/accounts/query-index.json`** (the `accounts` index in `helix-query.yaml`, include `/accounts/**`, built on preview), enriched with who can open each account from the worker's `/auth/accounts` (see *People with access* below). Pure helpers live in `account-catalog.js` (tested): `buildAccounts` keeps one entry per root (`/accounts/<slug>/` or `/accounts/<letter|0-9>/<slug>/`); the label is the root page's **`account` metadata**, then its title (unless `index`), then the folder slug; sub-pages only bump *Updated*. Table columns: Account · People with access · Updated · Open/Share; search (name, path, description, domain/email), rows per page 25/50/100, pagination, URL state `?q=&page=&size=`. Clicking a name opens a details dialog (path, description, Open account, Edit in DA, People with access). Opening an account writes `cp-recent-accounts` (read by `recent-accounts`). New accounts appear once their page is previewed.

**Dashboard layout (`scripts/dashboard-layout.js` + `styles/dashboard.css`).** `composeRoute()` in `scripts.js` runs `composeDashboard` on `/adobe/dashboard` when a `.customer-picker` exists. It builds the summit shell: heading (h1 forced to "Accounts"), a "Request in Digital Insights Hub" CTA, the picker, and a **Resources & guidance** rail with cards — Questions & help (Slack), Customer reports (DIH + dialog with the `report-requests` and coverage callouts), Sell with confidence (/adobe/portal, FluffyJaws, demo account, reading guidance dialog). Booth/event-staff UI from summit was intentionally dropped. On mobile the rail collapses behind a "Resources & guidance" link.

**People with access (`buildShareForm`, replaces the magic/share-link form).** The dialog lists who can open the account (`GET /auth/access?path=`): domain entries render as "Anyone @domain", emails verbatim. When the worker returns `canEdit` (`SHARE_EDIT=on`, currently **off** — until then the list is read-only and access is managed by editing the sheet in DA), anyone with access can **Give access** to another `@adobe.com` address (`POST /auth/share {path, email, notify}`; optional email with the account link via APO `SHARE_EMAIL_TEMPLATE`) and remove email entries (`DELETE /auth/share`); only admins see Remove on domain entries; the last entry can't be removed. **Copy account link** copies the plain account URL (no token — the recipient still signs in with Adobe). The table column is now **People with access** (entries, "Portal default" for accounts without their own row, accounts the viewer can't open are not listed at all: the worker filters `/accounts/query-index.json` per user — admins see every account — and the block also drops rows with `access:false`). Data comes from the worker's `GET /auth/accounts` (`{admin, defaultAccess, data:[{url, access, cug-groups?}]}`) because `/closed-user-groups.json` is now admin-only at the edge. Covered by `test/blocks/customer-picker.test.js`.

### footer
Renders copyright text and a horizontal list of legal links (Terms of use, Privacy policy, Cookie preferences, etc.). `loadFooter` awaits block decoration; on **localhost / 127.0.0.1** it skips work if the page has no `<footer>` (avoids fragment fetch noise in local AEM CLI). On other hosts it can create a `<footer>` when missing, then load the footer block.

## Authentication

### Email-based CUGs (current model, Dec 2026)
- **Login is Adobe IMS only** and only for `ALLOWED_LOGIN_DOMAINS` (`adobe.com`). Any other IMS identity is sent to `/403` without a session (`oauth.js`). Every gated page requires a session; non-Adobe sessions get `/403` (`cug.js`).
- **`cug-groups` cells mix domains and emails** (`adobe.com, jane@adobe.com`): an entry with `@` matches that exact email, otherwise the email's domain (`src/cug-group.js`). An account is "tight" to people once its row lists only emails — admins remove the `adobe.com` entry.
- **Admins** = `/admins` row of `closed-user-groups.json` (`cug-groups` = emails) plus the `ADMIN_EMAILS` var (`buergi@adobe.com`). Admins open every account and may remove domain entries. `/closed-user-groups.json` returns 404 to everyone else at the edge.
- **Sharing writes the sheet** (`src/share.js`, only when `SHARE_EDIT=on`; otherwise `POST`/`DELETE /auth/share` return 410): read-modify-write of `closed-user-groups.json` in DA (`DA_TOKEN` or `DA_CLIENT_ID`/`DA_CLIENT_SECRET`), verified by re-read (retries if DIH wrote concurrently), then preview+publish via `admin.hlx.page` (`HLX_ADMIN_TOKEN`, falls back to the DA token). Accounts without their own row get one seeded from the catch-all entries + the new email, so a share never narrows access. A 15-min KV "recent grant" (`grant:<root>:<email>`) bridges the cache lag so the recipient gets in at once; **revocations** still take up to ~10 min (cache TTLs).
- **Magic link, share link and staff login are off** (`MAGIC_LINK`/`SHARE_LINK`/`STAFF_LOGIN` ≠ `on` → endpoints answer 410, `?token=` ignored). They return in phase 2 for password-protected microsites; `portal-login` re-shows the forms only with the `magic`/`staff` block variants. The sections below describe that legacy behaviour.
- Covered by `test/share.test.js`, `test/cug-group.test.js`, `test/cug.test.js`, `test/index.test.js`. Setup: `SETUP.md` §2.5–2.5.1.

Auth is handled by the Cloudflare worker in `workers/cloudflare/cug-adobe-oauth-worker` (OAuth+PKCE via Adobe IMS, plus self-service magic links and staff-issued share links; CUG enforcement reads `x-aem-cug-*` headers from the origin). Token/session lifetimes (`src/session.js`): **magic link = 30 min** (`MAGIC_LINK_MAX_AGE`, self-service freshness); **share link = 7 days** (`SHARE_LINK_TTL`, booth hand-off). Session length is **per-login-type** (`sessionTtlForEmail`): a **staff** login (email domain in `STAFF_DOMAINS` = `adobe.com,semrush.com`) gets **4 days** (`EVENT_SESSION_TTL`) so an event device logged in over the weekend stays in all week; a **customer** session keeps **4 hours** (`SESSION_TTL`). Both the signed-JWT `exp` and the `auth_token` cookie `Max-Age` derive from that TTL. Applied at every mint point: OAuth callback and `?token=` magic/share-link redemption. Alongside the HttpOnly `auth_token`, the worker sets a non-HttpOnly **`signed_in` marker cookie** (`Max-Age = SESSION_TTL + 1 day`, so it outlives a timed-out session) carrying no identity/authorization — it only lets the header tell "session lapsed" from "never signed in" to show the expiry notice. The marker is set wherever a session is minted and cleared on `/auth/logout`.

**Why staff sessions open every customer page:** the live CUG config gates every customer page to `adobe.com, semrush.com, <customer-domain>`, so a logged-in Adobe/Semrush staff session can search the dashboard (`/adobe/dashboard`) and open any report directly, then email it to a customer with the existing **Share** button (7-day link). No per-customer links need to live on a device.

### Allowed domains come from the CUG sheet, not the origin header (`src/cugsheet.js`)

**Whether** a path is gated still comes from the origin's `x-aem-cug-required`. **Which** domains it allows is resolved from `/closed-user-groups.json` — the same sheet the DA "Protected Pages" tool (`tools/cug/cug.js`) reads — for paths under **`/accounts/`**; everywhere else the `x-aem-cug-groups` header still decides. Both `checkCugAccess` (page access) and `/auth/sharelink` (grant scoping) read it, so a minted link always matches what redemption will enforce.

**Scope is deliberately narrow.** Only the account namespace, which DIH creates and maintains, is automated — there, a wrong row can at worst expose one customer's own report folder. The other paths the sheet covers are internal surfaces (`/adobe**` the staff dashboard, `/data/**`, `/customers/**`, `/insights**`) and stay on the manually-applied header, so opening one still takes a deliberate human step. This matters because the automation removes a checkpoint: before, a sheet edit did nothing until someone ran the DA tool; now an account row is live within one cache TTL, unreviewed. Every 4,417 insight reports live under `/accounts/`, so the restriction costs nothing today.

**Why:** the header is served from the AEM Config Service, which is *only* written when a human clicks **Apply Page Access** in that DA tool, while DIH appends and publishes a sheet row for every account it generates. Between two clicks, new accounts fall through to the catch-all `/accounts**` row and look staff-only at the edge: the customer 403s on their own report and copy-mode sharing fails with "Page has no customer group to share". Observed 2026-08-03: the last apply had run mid-day 29 Jul, leaving 165 accounts (sheet rows 3992+, including `freshpet`) stale. Reading the sheet closes that window — a row is live within one cache TTL of publication, with no button to press.

**Safety properties.** The sheet can only narrow to the groups it names; it never makes a gated page public (`cug-required` is untouched) and is never consulted for public or session-less requests. Rows with blank `cug-groups` are skipped, exactly as the DA tool skips them, so they can't shadow a broader row. Matching mirrors the Config Service: trailing `*`/`**` is a prefix glob, everything else is exact, most specific wins. Any failure returns `null` and leaves the header in charge; resolution never throws. Note the header is a fallback for the *sheet being unavailable*, not a per-path one: the catch-all `/accounts**` row always matches, so inside the scope the sheet decides whenever it loaded at all.

**Cache and timing.** Cached per isolate for **5 min**, keyed by `ORIGIN_HOSTNAME`, on top of a 300s edge cache; a whole load (all pages) shares one **3s** deadline; failures back off for **60s** whether or not a stale copy survived, so an origin outage can't make every request re-attempt. **Stale-if-error** keeps the last good copy rather than dropping customers back to the staff-only header. The cost of that resilience is revocation lag: removing a domain from a row takes up to ~**10 min** to bite (isolate TTL + edge cache), and longer while the origin is failing — for an urgent revoke, edit the row *and* redeploy the worker. Loading and parsing the 4,157-row sheet measures ~3 ms once per isolate; matching is ~0.1 ms per request. Covered by `test/cugsheet.test.js`, plus sheet-vs-header cases in `test/cug.test.js` and `test/sharelink.test.js`.

The Config Service still needs an occasional apply for `cug-required` on genuinely new path *shapes* (existing static rules like `/accounts**` already cover every account), and accounts missing a sheet row entirely (e.g. `charter-hall`) still resolve to staff-only — that's a DIH-side data gap, not a config one.

### On-site event access (generic staff login)
For non-managed event iPads that can't do Adobe SSO/Okta, `POST /auth/staff-login` (`src/stafflogin.js`) takes `{ username, password }`, verifies it against the **`EVENT_STAFF_CREDENTIALS`** worker secret, and mints a full 4-day staff session (`groups: ['adobe.com','semrush.com']` → opens every customer page; the synthetic `<username>@adobe.com` identity also passes the share-link staff gate). The login UI exposes it as a de-emphasized **"Event staff access"** form in the `portal-login` block, below the Adobe-ID and magic-link options. The credential secret is a newline/comma list of `username:sha256hex(password)` pairs — set it with `wrangler secret put EVENT_STAFF_CREDENTIALS --env summit` (never commit it). **Kill switch:** generic-login tokens carry a `gen_epoch` claim equal to the `EVENT_CRED_EPOCH` var; bumping `EVENT_CRED_EPOCH` (in `wrangler.toml`, then redeploy) instantly revokes every generic session (real-staff OAuth/magic-link sessions carry no `gen_epoch` and are unaffected). After the event, rotate the password and/or bump the epoch.

## Telemetry & report-view attribution

Engagement is tracked with **Simple Analytics** (`window.sa_event`, loaded in `head.html`) plus Adobe **RUM** for performance. Insight pages mount `scripts/utils/insights-tracking.js` (events: `insights_pageview`, `insights_scroll_depth` at 25/50/75/100%, `insights_download_click`, `insights_cta_click`, `insights_section_view`) and `insights-feedback.js` (thumbs up/down + tags).

**Who viewed a report.** Each session records the login method it was minted from (`session.method` in the JWT — `oauth` | `staff` | `magiclink` | `sharelink`; set at every mint point in `src/index.js`/`stafflogin.js`). `/auth/me` returns that `method`. Client telemetry resolves it once via `scripts/utils/viewer-identity.js` and merges only `auth_method` into every event — **the viewer's email is never sent to Simple Analytics**, verified login or not. SA is used without a consent banner on the premise that events stay anonymous; attaching an email would identify a named individual and require consent we don't collect. (A short-lived PR briefly attached `viewer_email` for verified logins — reverted per legal/privacy review, see `fix/telemetry-drop-viewer-email`.) Identity resolution never throws and is time-capped (2s) so a slow auth endpoint can't block tracking.

Note: `/auth/me` runs in the Cloudflare worker, so `auth_method` attribution is only live behind the worker (not the bare `aem-cli` localhost preview, where it degrades to anonymous).

## Design Tokens

Global tokens defined in `styles/styles.css` with `light-dark()` for automatic dark mode. Report blocks alias them via `--rpt-*` tokens:

| Report Token | Purpose |
|---|---|
| `--rpt-surface` | Block backgrounds |
| `--rpt-border` | Card borders |
| `--rpt-text` | Primary text color |
| `--rpt-text-body` | Body/description copy (`#292929` / `#ccc`) |
| `--rpt-text-secondary` | Secondary text |
| `--rpt-text-muted` | Muted text |
| `--rpt-red` | Adobe red (`#e60000`) |

## Responsive Design

- **Breakpoint**: 1000px (mobile-first)
- **Desktop (>=1000px)**: Centered blocks, max-width 1200px, 24px side padding, 16px rounded corners
- **Mobile (<1000px)**: Edge-to-edge, no side padding, no rounded corners

### Insight pages — mobile polish
- Section spacing on insight pages collapses to `gap: 8px` with `padding: 0 0 8px` on `main` so the hero is flush against the header (no top gap) while subsequent sections sit 8px apart.
- Hero website badge (`.rh-insight-badge`) keeps the desktop white-pill styling on mobile (no dark-transparent override).
- Dark KPI strip (`.report-stats.dark .rs-dark-strip`) is a single solid-black surface on mobile — no 1px dividers between the 4 cells.
- Dark KPI strip's scroll-hint chevron + 36px bottom padding only apply when there is no `.rpt-widget-footer` callout below the grid (`:not(:has(.rpt-widget-footer))`) so the at-a-glance callout doesn't have empty space below it.
- Widget title bars unify across blocks: `.rai-section-head-strip` matches `.rav-section-head` at `(width < 768px)` — `min-height: 56px`, `padding: 10px 16px`, `font-size: 16px / 600`. "Your briefing" / "Search performance" read as peers of "LLM visibility" / "Performance insights".
- `.report-ai-visibility .rav-stats` uses `repeat(2, 1fr)` at every width (was 3-up base + 3-up `<768px`). LLM visibility's two stats sit at 50/50; tablet rule already used 2 columns.

## Remaining Work

### Polish
- Footer styling could be improved (currently uses default list rendering)
- Header nav sections are hidden (`display: none`) — could show on desktop
- Accessibility: Chart SVGs need better `aria-label` descriptions

### Potential Enhancements
- Report-carousel: Slide transition animations could be smoother
- Performance: Images in content/ are not optimized
