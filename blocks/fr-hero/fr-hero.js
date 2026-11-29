/**
 * Field-readiness hero: greeting + quick actions.
 *
 * Authored content model:
 *   Row 1: eyebrow <p>, <h1> (may contain "{name}"), subtitle <p>
 *   Row 2: <ul> of quick-action links (optional; the first is the primary CTA)
 *
 * "{name}" is replaced with the signed-in user's first name from /auth/me.
 * Without a session (or on localhost, where the worker isn't in front) the
 * placeholder and its leading comma are dropped.
 */

const NAME_TOKEN = /,?\s*\{name\}/;

export function firstNameFromEmail(email) {
  const local = (email || '').split('@')[0];
  const first = local.split(/[._-]/)[0];
  if (!first || /\d/.test(first)) return '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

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
  const name = user?.authenticated ? firstNameFromEmail(user.email) : '';
  if (name) heading.textContent = template.replace('{name}', name);
}

export default function init(el) {
  const [intro, actions] = [...el.querySelectorAll(':scope > div')];
  if (!intro) return;

  const content = intro.querySelector(':scope > div') || intro;
  content.className = 'fr-hero-intro';
  const heading = content.querySelector('h1, h2');
  const first = content.firstElementChild;
  if (heading && first?.tagName === 'P') first.classList.add('fr-hero-eyebrow');
  if (heading) personalize(heading);

  const list = actions?.querySelector('ul');
  el.textContent = '';
  el.append(content);
  if (!list) return;

  const nav = document.createElement('nav');
  nav.className = 'fr-hero-actions';
  nav.setAttribute('aria-label', 'Quick actions');
  list.querySelectorAll('a').forEach((a, i) => {
    a.className = i === 0 ? 'fr-hero-action primary' : 'fr-hero-action';
    nav.append(a);
  });
  el.append(nav);
}
