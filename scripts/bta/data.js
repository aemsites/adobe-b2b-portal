/*
 * Brand Theft Auto data: fetches the /data/bta workbook once, then normalises every sheet
 * into typed objects. Authored data is never trusted: bad rows are dropped with one grouped
 * console warning, and nothing here throws on bad content. All strings stay plain text for
 * textContent rendering.
 *
 * Workbook tabs are named `shared-<sheet>` so AEM delivers them in multi-sheet format.
 * The prefix is stripped here, so unprefixed tab names work too.
 */

export const STRENGTHS = [0.5, 1, 1.5];
const STATUSES = ['good', 'warn', 'crit', 'info', 'idle'];
const SWATCHES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];
const FRAME_KEYS = ['seen', 'pref', 'conv'];
const STORY_KEYS = ['open', 'seen', 'seenShow', 'pref', 'prefShow', 'conv', 'convShow'];
const SKYLINE_MAX = 6;

const str = (v) => (v == null ? '' : String(v).trim());
const num = (v) => {
  const s = str(v);
  if (!s) return NaN;
  return Number(s.replace(/[$,\s]/g, ''));
};
const bool = (v) => /^(true|yes|y|1|x)$/i.test(str(v));
// Header keys ignore case and punctuation, so "Skyline order" reads as skylineOrder.
const keyOf = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, '');

function rowReader(raw) {
  const map = {};
  Object.keys(raw || {}).forEach((k) => { map[keyOf(k)] = raw[k]; });
  return (k) => map[keyOf(k)];
}

/** Returns { sheetName: [rowReader, ...] } from a multi-sheet or single-sheet payload. */
function sheetsOf(json) {
  const out = {};
  if (!json || typeof json !== 'object') return out;
  const add = (name, sheet) => {
    const rows = sheet && Array.isArray(sheet.data) ? sheet.data : [];
    out[String(name).replace(/^shared-/, '')] = rows.map(rowReader);
  };
  if (Array.isArray(json[':names'])) json[':names'].forEach((n) => add(n, json[n]));
  else if (Array.isArray(json.data)) add('accounts', json);
  return out;
}

function bySort(rows) {
  return rows
    .map((r, i) => ({ r, i, s: num(r('sort')) }))
    .sort((a, b) => {
      const as = Number.isFinite(a.s) ? a.s : Infinity;
      const bs = Number.isFinite(b.s) ? b.s : Infinity;
      return as - bs || a.i - b.i;
    })
    .map((x) => x.r);
}

/** Snaps any number to the nearest allowed tactic strength. */
export function clampStrength(v) {
  const n = num(v);
  if (!Number.isFinite(n)) return 1;
  return STRENGTHS.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best), 1);
}

/**
 * Normalises a workbook payload. Returns { data, dropped } where dropped lists human-readable
 * reasons for every row that was skipped or corrected.
 */
export function normalise(json) {
  const S = sheetsOf(json);
  const rows = (name) => S[name] || [];
  const dropped = [];
  const drop = (sheet, i, why) => dropped.push(`${sheet} row ${i + 2}: ${why}`);

  const products = {};
  rows('products').forEach((r, i) => {
    const id = str(r('id'));
    if (!id) { drop('products', i, 'missing id'); return; }
    if (products[id]) { drop('products', i, `duplicate id "${id}"`); return; }
    let swatch = str(r('swatch')).toLowerCase();
    if (!SWATCHES.includes(swatch)) {
      drop('products', i, `swatch "${swatch}" is not c1 to c7, using c7`);
      swatch = 'c7';
    }
    products[id] = { id, name: str(r('name')) || id, swatch };
  });

  const accounts = [];
  const byId = {};
  rows('accounts').forEach((r, i) => {
    const id = str(r('id'));
    if (!id) { drop('accounts', i, 'missing id'); return; }
    if (byId[id]) { drop('accounts', i, `duplicate id "${id}"`); return; }
    let status = str(r('status')).toLowerCase();
    if (!STATUSES.includes(status)) {
      if (status) drop('accounts', i, `status "${status}" is not one of ${STATUSES.join(', ')}, using idle`);
      status = 'idle';
    }
    const a = {
      id,
      name: str(r('name')) || id,
      industry: str(r('industry')),
      country: str(r('country')),
      tech: str(r('tech')),
      renewal: str(r('renewal')),
      status,
      statusLabel: str(r('statusLabel')),
      insight: str(r('insight')),
      play: str(r('play')),
      playWhy: str(r('playWhy')),
      talk: str(r('talk')),
      skylineOrder: num(r('skylineOrder')),
      opp: {},
      total: 0,
      next: [],
      reports: [],
    };
    accounts.push(a);
    byId[id] = a;
  });

  rows('opportunities').forEach((r, i) => {
    const a = byId[str(r('account'))];
    const product = str(r('product'));
    const value = num(r('value'));
    if (!a) { drop('opportunities', i, `unknown account "${str(r('account'))}"`); return; }
    if (!products[product]) { drop('opportunities', i, `unknown product "${product}"`); return; }
    if (!Number.isFinite(value) || value < 0) { drop('opportunities', i, `value "${str(r('value'))}" is not a positive number`); return; }
    a.opp[product] = (a.opp[product] || 0) + value;
  });
  accounts.forEach((a) => {
    a.total = Object.keys(a.opp).reduce((s, k) => s + a.opp[k], 0);
  });

  bySort(rows('next-steps')).forEach((r) => {
    const a = byId[str(r('account'))];
    const text = str(r('text'));
    if (a && text) a.next.push(text);
    else dropped.push(`next-steps: skipped "${text || '(empty)'}" for account "${str(r('account'))}"`);
  });

  rows('reports').forEach((r, i) => {
    const a = byId[str(r('account'))];
    if (!a) { drop('reports', i, `unknown account "${str(r('account'))}"`); return; }
    if (!str(r('title'))) { drop('reports', i, 'missing title'); return; }
    a.reports.push({ title: str(r('title')), date: str(r('date')) });
  });

  const stories = {};
  rows('stories').forEach((r, i) => {
    const id = str(r('account'));
    if (!byId[id]) { drop('stories', i, `unknown account "${id}"`); return; }
    stories[id] = {};
    STORY_KEYS.forEach((k) => { stories[id][k] = str(r(k)); });
  });

  const frame = [];
  rows('story-frame').forEach((r, i) => {
    const key = str(r('key')).toLowerCase();
    if (!FRAME_KEYS.includes(key) || frame.some((f) => f.key === key)) {
      drop('story-frame', i, `key "${key}" is not one of ${FRAME_KEYS.join(', ')} or is repeated`);
      return;
    }
    frame.push({ key, title: str(r('title')), description: str(r('description')) });
  });

  const stages = [];
  bySort(rows('stages')).forEach((r) => {
    const name = str(r('name'));
    let p = num(r('probability'));
    if (!name) { dropped.push('stages: skipped a row with no name'); return; }
    if (p > 1 && p <= 100) p /= 100; // tolerate "75" meaning 75 percent
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      dropped.push(`stages: "${name}" probability "${str(r('probability'))}" is not 0 to 1, using 0`);
      p = 0;
    }
    stages.push({ name, vehicle: str(r('vehicle')), probability: p });
  });

  const objections = [];
  let bonus = null;
  bySort(rows('objections')).forEach((r) => {
    const question = str(r('question'));
    if (!question) { dropped.push('objections: skipped a row with no question'); return; }
    const account = str(r('account'));
    if (account && !byId[account]) dropped.push(`objections: "${question}" names unknown account "${account}", ignoring it`);
    const o = {
      question,
      answer: str(r('answer')),
      show: str(r('show')),
      account: byId[account] ? account : null,
    };
    if (!bool(r('bonus'))) objections.push(o);
    else if (!bonus) bonus = o;
    else dropped.push(`objections: only one bonus objection is used, skipped "${question}"`);
  });

  const tips = bySort(rows('tips')).map((r) => str(r('text'))).filter(Boolean);

  const rounds = [];
  rows('rounds').forEach((r, i) => {
    const round = num(r('round'));
    if (![1, 2, 3].includes(round) || rounds.some((x) => x.round === round)) {
      drop('rounds', i, `round "${str(r('round'))}" is not 1, 2 or 3, or is repeated`);
      return;
    }
    rounds.push({
      round,
      eyebrow: str(r('eyebrow')),
      title: str(r('title')),
      description: str(r('description')),
      done: str(r('done')),
      tactics: [],
    });
  });
  rounds.sort((a, b) => a.round - b.round);

  const tacticIds = {};
  bySort(rows('tactics')).forEach((r) => {
    const id = str(r('id'));
    const R = rounds.find((x) => x.round === num(r('round')));
    if (!id) { dropped.push(`tactics: skipped "${str(r('name'))}" with no id`); return; }
    if (!R) { dropped.push(`tactics: "${id}" has round "${str(r('round'))}" with no matching round row`); return; }
    if (tacticIds[id]) { dropped.push(`tactics: duplicate id "${id}"`); return; }
    const strength = clampStrength(r('strength'));
    if (num(r('strength')) !== strength) dropped.push(`tactics: "${id}" strength "${str(r('strength'))}" snapped to ${strength}`);
    tacticIds[id] = true;
    R.tactics.push({
      id,
      round: R.round,
      icon: str(r('icon')),
      strength,
      name: str(r('name')) || id,
      description: str(r('description')),
    });
  });

  const impact = {};
  rows('impact').forEach((r, i) => {
    const n = num(r('strength'));
    if (!STRENGTHS.includes(n)) { drop('impact', i, `strength "${str(r('strength'))}" is not 0.5, 1 or 1.5`); return; }
    impact[n] = { toast: str(r('toast')), label: str(r('label')) };
  });

  const placed = accounts
    .filter((a) => Number.isFinite(a.skylineOrder))
    .sort((a, b) => a.skylineOrder - b.skylineOrder);
  placed.slice(SKYLINE_MAX).forEach((a) => dropped.push(`skyline: "${a.id}" left off, the skyline holds ${SKYLINE_MAX} accounts`));
  const skyline = placed.slice(0, SKYLINE_MAX).map((a) => a.id);

  return {
    data: {
      products, accounts, skyline, stories, frame, stages, objections, bonus, tips, rounds, impact,
    },
    dropped,
  };
}

function warn(dropped) {
  if (!dropped.length || typeof console === 'undefined') return;
  /* eslint-disable no-console */
  console.groupCollapsed(`BTA data: ${dropped.length} row(s) skipped or corrected`);
  dropped.forEach((d) => console.warn(d));
  console.groupEnd();
  /* eslint-enable no-console */
}

const cache = new Map();

/**
 * Fetches and normalises the workbook once per URL. Resolves with the normalised data and emits
 * `bta:data` on document. On a network or parse failure it resolves with empty data, so blocks
 * render what they can, and the next call retries.
 */
export default function loadData(url = '/enablement/data/bta.json') {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`${url} returned ${res.status}`);
      return res.json();
    })
    .then((json) => {
      const { data, dropped } = normalise(json);
      warn(dropped);
      if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('bta:data', { detail: data }));
      return data;
    })
    .catch((err) => {
      cache.delete(url);
      // eslint-disable-next-line no-console
      console.error('BTA data could not be loaded', err);
      return normalise({}).data;
    });
  cache.set(url, p);
  return p;
}
