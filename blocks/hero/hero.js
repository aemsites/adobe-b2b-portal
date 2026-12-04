/**
 * Hero: greeting + quick actions.
 *
 * Authored content model:
 *   Row 1: eyebrow <p>, <h1> (may contain "{name}"), subtitle <p>
 *   Row 2: <ul> of quick-action links (optional; the first is the primary CTA)
 *
 * "{name}" is replaced with the signed-in user's first name from /auth/me.
 * Without a session (or on localhost, where the worker isn't in front) the
 * placeholder and its leading comma are dropped.
 *
 * The hero also switches its page into the portal home layout
 * (`body.portal-page`, styles/portal.css): two-column card grid on desktop.
 */

import { getConfig, loadStyle } from '../../scripts/ak.js';
import firstNameOf from '../../scripts/utils/first-name.js';

const NAME_TOKEN = /,?\s*\{name\}/;

async function fetchUser() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2000);
    const resp = await fetch('/auth/me', { signal: ctrl.signal });
    clearTimeout(timer);
    return resp.ok ? await resp.json() : null;
  } catch {
    return null;
  }
}

async function personalize(heading) {
  const template = heading.textContent;
  if (!NAME_TOKEN.test(template)) return;
  heading.textContent = template.replace(NAME_TOKEN, '');
  const user = await fetchUser();
  const name = user?.authenticated ? firstNameOf(user) : '';
  if (!name) return;
  const [before, after] = template.split('{name}');
  const accent = document.createElement('span');
  accent.className = 'hero-name';
  accent.textContent = name;
  heading.replaceChildren(before, accent, after);
}

function arrow() {
  const span = document.createElement('span');
  span.className = 'hero-action-arrow';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = '\u2192';
  return span;
}

export default async function init(el) {
  const { codeBase = '' } = getConfig();
  const theme = loadStyle(`${codeBase}/styles/portal.css`);
  document.body.classList.add('portal-page');

  const [intro, actions] = [...el.querySelectorAll(':scope > div')];
  if (!intro) return;

  const content = intro.querySelector(':scope > div') || intro;
  content.className = 'hero-intro';
  const heading = content.querySelector('h1, h2');
  const first = content.firstElementChild;
  if (heading && first?.tagName === 'P') first.classList.add('hero-eyebrow');
  if (heading) personalize(heading);

  const list = actions?.querySelector('ul');
  el.textContent = '';
  el.append(content);

  if (list) {
    const nav = document.createElement('nav');
    nav.className = 'hero-actions';
    nav.setAttribute('aria-label', 'Quick actions');
    list.querySelectorAll('a').forEach((a, i) => {
      a.className = i === 0 ? 'hero-action primary' : 'hero-action';
      const label = document.createElement('span');
      label.className = 'hero-action-label';
      label.append(...a.childNodes);
      a.append(label, arrow());
      if (new URL(a.href, window.location.href).origin !== window.location.origin) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      nav.append(a);
    });
    el.append(nav);
  }
  await theme;
}
