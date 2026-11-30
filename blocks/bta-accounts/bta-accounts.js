/*
 * BTA Accounts: summary, product mix, ranked account list and the detail pane with the
 * "Account plan" and "Tell the story" tabs and the five-stage commitment meter.
 * Ported from prototype/sko-portal.html (viewAccounts, detail, plan, story, setCommit).
 *
 * Block table (key | value, any order, keys ignore case): Heading, Lead, Data, plus optional
 * label rows that override the interface copy (see LABELS).
 *
 * Talks to the other blocks only through events: listens for bta:select, emits bta:select when
 * the user picks an account or tab, and bta:commit when a commitment changes.
 */
import { readBlockConfig } from '../../scripts/bta/config.js';
import loadData from '../../scripts/bta/data.js';
import renameAccounts from '../../scripts/bta/rename.js';
import { EVENTS, emit, on, whenPortalReady } from '../../scripts/bta/state.js';
import {
  fill, h, highlightNodes, labels, loadCommits, money, saveCommits, stageOf, tierOf, ticksOf,
  weighted,
} from '../../scripts/bta/portal.js';

const LABELS = {
  Heading: 'Your accounts, ranked by opportunity',
  Lead: 'Each account shows what Adobe already sells there, what is left to win, and how to tell the story in your next meeting.',
  'Total label': 'Combined opportunity',
  'Total note': 'across {count} assigned accounts',
  'Mix label': 'Where the value sits',
  'List label': 'Accounts',
  'Sort label': 'Sort',
  'Sort by value': 'Opportunity',
  'Sort by name': 'Name',
  'Value note': 'estimated opportunity',
  'Stage pill': '{stage} / {weighted} weighted',
  'Tabs label': 'Account view',
  'Plan tab': 'Account plan',
  'Story tab': 'Tell the story',
  'Tech label': 'Current technology',
  'Contract label': 'Contract',
  'Health label': 'Health',
  'Insight label': 'What the insight report found',
  'Play label': 'Recommended play',
  'Talk label': 'Talk track.',
  'Next label': 'In your next meeting',
  'Products label': 'Opportunity by product',
  'Reports label': 'Source reports',
  'Meter weighted': '{weighted} weighted of {total}',
  'Meter note': 'Each commitment below moves the deal one step and upgrades your ride in the skyline. Weights are illustrative.',
  'Built title': 'How this was built.',
  'Built text': 'The grey frame is the standard three-part story. The highlighted words come from this account: {{insight report}}, {{current technology}}, {{contract timing}} and {{opportunity value}}.',
  'Open label': 'Open with this',
  'Worth label': 'What it is worth to you:',
  'Worth text': '{value} across {products}.',
  'Show label': 'Show:',
  'Commit label': 'I will do this',
  'Committed label': '✓ Committed',
  'AE title': 'If you are the account executive',
  'AE text': 'Keep it to the opening line and the three parts. One live moment is enough.',
  'SC title': 'If you are the solution consultant',
  'SC text': 'Run the Show item under each part and be ready for the lower-cost alternative objection.',
};

function num(text) {
  return h('span', { class: 'num' }, text);
}

async function init(block, config) {
  const L = labels(config, LABELS);

  const [intro, raw] = await Promise.all([whenPortalReady(), loadData(config.data || '/enablement/data/bta.json')]);
  let data = renameAccounts(raw, intro && intro.names);
  const { accounts, products, stages } = data;
  if (!accounts.length) {
    block.replaceChildren(h('h2', null, L.Heading), h('p', { class: 'lead' }, L.Lead));
    return;
  }

  const state = { acct: accounts[0].id, sort: 'value', pane: 'plan' };
  let commits = loadCommits();
  const cur = () => accounts.find((a) => a.id === state.acct) || accounts[0];
  const tier = (id) => tierOf(commits, id);
  const stage = (id) => stageOf(stages, tier(id));
  const product = (k) => products[k] || { name: k, swatch: 'c7' };

  function commitButton(i, ticks) {
    return h('button', { class: ticks[i] ? 'commit done' : 'commit', 'data-commit': i, 'aria-pressed': String(!!ticks[i]) }, ticks[i] ? L['Committed label'] : L['Commit label']);
  }

  function plan(a) {
    const ks = Object.keys(a.opp).sort((x, y) => a.opp[y] - a.opp[x]);
    const bar = (k) => {
      const s = h('span', { class: product(k).swatch });
      s.style.width = `${(a.opp[k] / a.total) * 100}%`;
      return s;
    };
    return [
      h(
        'div',
        { class: 'facts' },
        h('div', { class: 'fact' }, h('div', { class: 'k' }, L['Tech label']), h('div', { class: 'v' }, a.tech)),
        h('div', { class: 'fact' }, h('div', { class: 'k' }, L['Contract label']), h('div', { class: 'v' }, a.renewal)),
        h('div', { class: 'fact' }, h('div', { class: 'k' }, L['Health label']), h('div', { class: 'v' }, h('span', { class: `pill ${a.status}` }, a.statusLabel))),
      ),
      h('div', null, h('h3', null, L['Insight label']), h('p', { class: 'insight' }, a.insight)),
      h(
        'div',
        { class: 'play' },
        h('span', { class: 'eyebrow' }, L['Play label']),
        h('h3', null, a.play),
        h('div', null, a.playWhy),
        h('div', { class: 'talk' }, h('b', null, L['Talk label']), ` ${a.talk}`),
      ),
      h(
        'div',
        { class: 'cols' },
        h('div', null, h('h3', null, L['Next label']), h('ol', { class: 'steps' }, a.next.map((s) => h('li', null, s)))),
        h(
          'div',
          null,
          h('h3', null, L['Products label']),
          h('div', { class: 'brk' }, ks.map((k) => h(
            'div',
            { class: 'brk-row' },
            h('span', null, product(k).name),
            h('div', { class: 'track' }, bar(k)),
            h('b', { class: 'num' }, money(a.opp[k])),
          ))),
        ),
      ),
      h('div', null, h('h3', null, L['Reports label']), h('div', { class: 'reports' }, a.reports.map((r) => h('div', { class: 'report' }, h('span', null, r.title), h('span', null, r.date))))),
    ];
  }

  function story(a) {
    const s = data.stories[a.id] || {};
    const ck = ticksOf(commits, a.id);
    const t = tier(a.id);
    const st = stageOf(stages, t);
    const show = (text) => h('p', { class: 'show' }, h('b', null, L['Show label']), ` ${text || ''}`);
    const parts = data.frame.map((f, i) => h(
      'div',
      { class: 'part' },
      h('div', { class: 'frame' }, h('b', null, f.title), h('span', null, f.description)),
      h('div', { class: 'say' }, h('p', null, highlightNodes(s[f.key] || '')), show(s[`${f.key}Show`]), commitButton(i + 1, ck)),
    ));
    const segs = stages.slice(0, 5).map((x, i) => {
      let cls = 'stg';
      if (i < t) cls += ' past';
      else if (i === t) cls += ' now';
      return h('div', { class: cls }, h('b', null, x.name), h('span', null, x.vehicle));
    });
    return [
      h(
        'div',
        { class: 'meter' },
        h(
          'div',
          { class: 'm-head' },
          h('b', null, `${st.name} `, h('span', { class: 'crumb' }, `/ ${st.vehicle}`)),
          h('span', { class: 'num' }, fill(L['Meter weighted'], { weighted: h('b', null, money(weighted(a, stages, t))), total: money(a.total) })),
        ),
        h('div', { class: 'stgs' }, segs),
        h('div', { class: 'crumb meter-note' }, L['Meter note']),
      ),
      h('div', { class: 'built' }, h('b', null, L['Built title']), ' ', highlightNodes(L['Built text'])),
      h(
        'div',
        { class: 'open' },
        h('span', { class: 'eyebrow' }, L['Open label']),
        h('q', null, highlightNodes(s.open || '')),
        h('div', { class: 'for-you' }, h('b', null, L['Worth label']), ' ', fill(L['Worth text'], {
          value: num(money(a.total)),
          products: Object.keys(a.opp).map((k) => product(k).name).join(', '),
        })),
        commitButton(0, ck),
      ),
      h('div', { class: 'parts' }, parts),
      h(
        'div',
        { class: 'split' },
        h('div', null, h('h3', null, L['AE title']), h('p', null, L['AE text'])),
        h('div', null, h('h3', null, L['SC title']), h('p', null, L['SC text'])),
      ),
    ];
  }

  function detail() {
    const a = cur();
    const st = stage(a.id);
    return [
      h(
        'div',
        { class: 'd-head' },
        h('div', null, h('span', { class: 'eyebrow' }, `${a.industry} / ${a.country}`), h('h2', null, a.name)),
        h(
          'div',
          { class: 'val' },
          h('b', { class: 'num' }, money(a.total)),
          h('span', { class: 'crumb' }, L['Value note']),
          h('span', { class: 'pill info' }, fill(L['Stage pill'], { stage: st.name, weighted: money(weighted(a, stages, tier(a.id))) })),
        ),
      ),
      h(
        'div',
        { class: 'seg', role: 'group', 'aria-label': L['Tabs label'] },
        h('button', { 'data-pane': 'plan', 'aria-pressed': String(state.pane === 'plan') }, L['Plan tab']),
        h('button', { 'data-pane': 'story', 'aria-pressed': String(state.pane === 'story') }, L['Story tab']),
      ),
      ...(state.pane === 'plan' ? plan(cur()) : story(cur())),
    ];
  }

  function view() {
    let tot = 0;
    const byP = {};
    accounts.forEach((a) => {
      tot += a.total;
      Object.keys(a.opp).forEach((k) => { byP[k] = (byP[k] || 0) + a.opp[k]; });
    });
    const keys = Object.keys(products).filter((k) => byP[k]).sort((a, b) => byP[b] - byP[a]);
    const bar = keys.map((k) => {
      const s = h('span', { class: products[k].swatch, title: products[k].name });
      s.style.width = `${(byP[k] / tot) * 100}%`;
      return s;
    });
    const list = accounts.slice().sort((a, b) => (state.sort === 'value' ? b.total - a.total : a.name.localeCompare(b.name)));
    const sort = h(
      'select',
      { class: 'sort', 'data-sort': '' },
      h('option', { value: 'value', selected: state.sort === 'value' }, L['Sort by value']),
      h('option', { value: 'name', selected: state.sort === 'name' }, L['Sort by name']),
    );
    return [
      h('h2', null, L.Heading),
      h('p', { class: 'lead' }, L.Lead),
      h(
        'div',
        { class: 'summary' },
        h(
          'div',
          { class: 'panel total' },
          h('span', { class: 'eyebrow' }, L['Total label']),
          h('span', { class: 'big num' }, money(tot)),
          h('span', { class: 'sub' }, fill(L['Total note'], { count: accounts.length })),
        ),
        h(
          'div',
          { class: 'panel mix' },
          h('span', { class: 'eyebrow' }, L['Mix label']),
          h('div', { class: 'bar' }, bar),
          h('div', { class: 'legend' }, keys.map((k) => h('span', null, h('i', { class: products[k].swatch }), `${products[k].name} `, h('b', { class: 'num' }, money(byP[k]))))),
        ),
      ),
      h(
        'div',
        { class: 'work' },
        h(
          'div',
          { class: 'panel list' },
          h('div', { class: 'list-head' }, h('b', null, L['List label']), h('label', { class: 'crumb' }, `${L['Sort label']} `, sort)),
          list.map((a) => h(
            'button',
            { class: 'acct', 'data-acct': a.id, 'aria-current': a.id === state.acct ? 'true' : null },
            h('div', { class: 'row1' }, h('span', null, a.name), h('span', { class: 'num' }, money(a.total))),
            h('div', { class: 'row2' }, h('span', null, `${a.industry} / ${stage(a.id).name}`), h('span', { class: `pill ${a.status}` }, a.statusLabel)),
          )),
        ),
        h('div', { class: 'panel detail', id: 'detail' }, detail()),
      ),
    ];
  }

  // Re-rendering replaces the buttons, so focus moves to the equivalent new control.
  function keepFocus(render) {
    const f = document.activeElement;
    const sel = f && block.contains(f) && ['acct', 'pane', 'commit', 'sort']
      .map((k) => (f.dataset[k] !== undefined ? `[data-${k}="${f.dataset[k]}"]` : null))
      .find(Boolean);
    render();
    if (sel) {
      const next = block.querySelector(sel);
      if (next) next.focus({ preventScroll: true });
    }
  }

  const route = () => keepFocus(() => block.replaceChildren(...view()));
  const renderDetail = () => keepFocus(() => block.querySelector('#detail').replaceChildren(...detail()));
  // kind tells the skyline whether an account or a tab was picked; only an account shows a toast.
  const announce = (kind) => emit(EVENTS.select, { accountId: state.acct, pane: state.pane, kind, source: 'accounts' });

  function setCommit(i) {
    const id = state.acct;
    const was = tier(id);
    const ticks = ticksOf(commits, id);
    ticks[i] = ticks[i] ? 0 : 1;
    commits = { ...commits, [id]: ticks };
    saveCommits(commits);
    route();
    emit(EVENTS.commit, { accountId: id, ticks, tier: tier(id), previousTier: was });
  }

  block.addEventListener('click', (e) => {
    const t = e.target.closest('[data-acct],[data-pane],[data-commit]');
    if (!t) return;
    if (t.dataset.commit !== undefined) {
      setCommit(Number(t.dataset.commit));
    } else if (t.dataset.acct) {
      state.acct = t.dataset.acct;
      route();
      announce('account');
    } else if (t.dataset.pane) {
      state.pane = t.dataset.pane;
      renderDetail();
      announce('pane');
    }
  });
  block.addEventListener('change', (e) => {
    if (e.target.dataset.sort === undefined) return;
    state.sort = e.target.value;
    route();
  });

  on(EVENTS.select, (d) => {
    if (!d || d.source === 'accounts') return;
    if (d.accountId && accounts.some((a) => a.id === d.accountId)) state.acct = d.accountId;
    if (d.pane === 'plan' || d.pane === 'story') state.pane = d.pane;
    route();
    if (d.scroll) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      block.querySelector('#detail').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    }
  });
  on(EVENTS.enter, (d) => {
    data = renameAccounts(raw, d && d.names);
    accounts.splice(0, accounts.length, ...data.accounts);
    route();
  });

  route();
}

/*
 * Returns at once so the section shows and the next sections load; the block waits for the portal
 * in the background. EDS keeps a section hidden until its blocks decorate, so waiting here for the
 * intro would hold back every section after this one.
 */
export default function decorate(block) {
  const config = readBlockConfig(block);
  block.replaceChildren();
  init(block, config).catch((err) => {
    // eslint-disable-next-line no-console
    console.error('bta-accounts failed', err);
  });
}
