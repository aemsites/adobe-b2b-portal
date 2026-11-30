/*
 * Block helpers from the aem.js boilerplate that ak.js does not provide.
 */

export function toClassName(name) {
  return typeof name === 'string'
    ? name
      .toLowerCase()
      .replace(/[^0-9a-z]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    : '';
}

/**
 * Reads key | value rows into an object keyed by class-name style keys.
 * Links resolve to their href, images to their src, several paragraphs to an array.
 */
export function readBlockConfig(block) {
  const config = {};
  block.querySelectorAll(':scope > div').forEach((row) => {
    const [key, col] = row.children;
    if (!col) return;
    const pick = (sel, attr) => {
      const els = [...col.querySelectorAll(sel)];
      if (!els.length) return undefined;
      const vals = els.map((el) => (attr ? el[attr] : el.textContent));
      return vals.length === 1 ? vals[0] : vals;
    };
    config[toClassName(key.textContent)] = pick('a', 'href')
      ?? pick('img', 'src')
      ?? pick('p')
      ?? col.textContent;
  });
  return config;
}

/**
 * ak.js does not mark blocks as loaded; other BTA code waits for this attribute.
 */
export function markLoaded(block) {
  block.dataset.blockStatus = 'loaded';
}

/** Turns "martin.buergi@adobe.com" into "Martin Buergi". */
export function nameFromEmail(email) {
  const local = (email || '').split('@')[0];
  return local
    .split(/[._-]+/)
    .filter((part) => part && !/\d/.test(part))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Display name of the signed-in user from the auth worker's /auth/me, or '' when signed out
 * or the worker isn't in front (localhost). Never throws.
 */
export async function signedInName() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const resp = await fetch('/auth/me', { credentials: 'same-origin', signal: ctrl.signal });
    clearTimeout(timer);
    const me = resp.ok ? await resp.json() : null;
    if (!me?.authenticated) return '';
    return (me.name || '').trim() || nameFromEmail(me.email);
  } catch {
    return '';
  }
}
