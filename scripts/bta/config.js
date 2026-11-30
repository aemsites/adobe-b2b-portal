/*
 * Block helpers from the aem.js boilerplate that ak.js does not provide.
 */

import firstNameOf from '../utils/first-name.js';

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

/**
 * Session from the auth worker's /auth/me:
 *   { state: 'signed-in', name } with a session (name = first name, may be ''),
 *   { state: 'signed-out' } when the worker answers without one (401),
 *   { state: 'unavailable' } where no worker is in front (aem.page, localhost) or on errors.
 * Never throws.
 */
export async function getSession() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const resp = await fetch('/auth/me', { credentials: 'same-origin', signal: ctrl.signal });
    clearTimeout(timer);
    const me = await resp.json().catch(() => null);
    if (me?.authenticated) {
      return { state: 'signed-in', name: firstNameOf(me) };
    }
    if (resp.status === 401 && me && me.authenticated === false) return { state: 'signed-out' };
    return { state: 'unavailable' };
  } catch {
    return { state: 'unavailable' };
  }
}

/**
 * Sends the visitor through login, then back to `target`: a path (starting with `/`),
 * or an action name, which returns to this page with `?bta=<action>`.
 */
export function loginAndReturn(target) {
  if (target.startsWith('/')) {
    window.location.href = `/auth/portal?redirect=${encodeURIComponent(target)}`;
    return;
  }
  const back = new URL(window.location.href);
  back.searchParams.set('bta', target);
  window.location.href = `/auth/portal?redirect=${encodeURIComponent(`${back.pathname}${back.search}`)}`;
}
