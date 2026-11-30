/*
 * Brand Theft Auto shared state: a localStorage wrapper that never throws, the event bus the
 * blocks use to talk to each other, and the hand-off of game results from the intro to the portal.
 *
 * The storage keys are the prototype's, so testers keep their progress.
 */

export const KEYS = {
  intro: 'sko-intro',
  commit: 'sko-commit',
  seen: 'sko-seen',
  eggs: 'sko-eggs',
  visit: 'sko-visit',
  music: 'sko-music',
};

/**
 * Events dispatched on document. Blocks listen instead of calling each other, so an author can
 * leave a block off the page without breaking the others.
 */
export const EVENTS = {
  data: 'bta:data', // normalised data, from data.js
  enter: 'bta:enter', // { user, names, lv, rings }, from bta-intro on submit or skip
  select: 'bta:select', // { accountId, pane }, from skyline and accounts
  commit: 'bta:commit', // { accountId, ticks }, from accounts
  pulse: 'bta:pulse', // { accountId }, from objections
  egg: 'bta:egg', // { id: 'van' | 'sun' }, from skyline when an easter egg is found
};

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads a JSON value; returns fallback when missing, unreadable or storage is blocked. */
export function load(key, fallback) {
  try {
    const v = storage().getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

/** Writes a JSON value; silently does nothing when storage is blocked or full. */
export function save(key, value) {
  try {
    storage().setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: the page still works, progress just is not kept
  }
}

export function emit(name, detail, target = document) {
  target.dispatchEvent(new CustomEvent(name, { detail }));
}

/** Listens for a bus event; the handler receives the detail. Returns an unsubscribe function. */
export function on(name, handler, target = document) {
  const fn = (e) => handler(e.detail);
  target.addEventListener(name, fn);
  return () => target.removeEventListener(name, fn);
}

const LEVEL_ROUNDS = 3;

function levels(lv, buildings) {
  const cell = (r, i) => {
    const n = Number(lv && lv[r] && lv[r][i]);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const row = (r) => Array.from({ length: buildings }, (_, i) => cell(r, i));
  return Array.from({ length: LEVEL_ROUNDS }, (_, r) => row(r));
}

function rings(list, buildings) {
  if (!Array.isArray(list)) return [];
  return list.filter((x) => Array.isArray(x)
    && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < buildings
    && Number.isInteger(x[1]) && x[1] >= 0 && x[1] < LEVEL_ROUNDS)
    // A ring saved without a strength counts as strong, as the prototype's KIT.ring() does.
    .map((x) => [x[0], x[1], Number.isFinite(x[2]) && x[2] > 0 ? x[2] : 1.5]);
}

/**
 * Normalises a game result: { done, user, names, lv, rings }.
 * lv is [round][building] impact; rings is [[buildingIndex, round, strength], ...].
 */
export function introState(x, buildings = 6) {
  const v = x && typeof x === 'object' ? x : {};
  return {
    done: !!v.done,
    user: typeof v.user === 'string' ? v.user : '',
    names: Array.from({ length: buildings }, (_, i) => (Array.isArray(v.names) && typeof v.names[i] === 'string' ? v.names[i] : '')),
    lv: levels(v.lv, buildings),
    rings: rings(v.rings, buildings),
  };
}

/** The saved game result, or null when the intro has never been finished. */
export function loadIntro(buildings = 6) {
  const v = load(KEYS.intro, null);
  return v ? introState(v, buildings) : null;
}

let entered = null;

/**
 * Saves the game result and tells the portal blocks to start, as the prototype's enterPortal()
 * does.
 */
export function enterPortal(result, buildings = 6) {
  const detail = introState({ ...result, done: true }, buildings);
  save(KEYS.intro, detail);
  entered = detail;
  if (typeof document !== 'undefined' && document.documentElement) delete document.documentElement.dataset.btaIntro;
  emit(EVENTS.enter, detail);
  return detail;
}

/** The intro marks itself open with this while it covers the page. */
export function setIntroOpen(open) {
  if (open) document.documentElement.dataset.btaIntro = 'open';
  else delete document.documentElement.dataset.btaIntro;
}

/* An intro block authored on the page that has not finished decorating yet. */
function pendingIntro() {
  if (typeof document.querySelector !== 'function') return null;
  const el = document.querySelector('.bta-intro');
  return el && el.dataset.blockStatus !== 'loaded' ? el : null;
}

/**
 * Resolves when the portal blocks may start: straight away when there is no intro, otherwise on
 * bta:enter. An intro authored after a portal block is waited for until it has decorated, so the
 * page works in any block order. Resolves with the game result, or the saved one, or null.
 */
export function whenPortalReady() {
  if (entered) return Promise.resolve(entered);
  const pending = document.documentElement.dataset.btaIntro !== 'open' && pendingIntro();
  if (pending) {
    return new Promise((resolve) => {
      const mo = new MutationObserver(() => {
        if (document.documentElement.dataset.btaIntro !== 'open' && pendingIntro()) return;
        mo.disconnect();
        resolve(whenPortalReady());
      });
      mo.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-bta-intro', 'data-block-status'] });
    });
  }
  if (document.documentElement.dataset.btaIntro !== 'open') return Promise.resolve(loadIntro());
  return new Promise((resolve) => {
    const off = on(EVENTS.enter, (d) => {
      off();
      resolve(d);
    });
  });
}
