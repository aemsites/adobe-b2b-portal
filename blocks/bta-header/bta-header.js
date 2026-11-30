import { getMetadata } from '../../scripts/ak.js';
import { loadFragment } from '../fragment/fragment.js';
import { EVENTS, loadIntro, on } from '../../scripts/bta/state.js';
import { h, initials } from '../../scripts/bta/portal.js';
import { markLoaded } from '../../scripts/bta/config.js';

const DEFAULTS = {
  title: 'Brand Theft Auto',
  subtitle: 'SKO account portal for account executives and solution consultants',
  banner: 'Prototype with sample data. Account names, values and plays are placeholders until the account-assignment and insight-report feeds are connected.',
  replay: 'Replay intro',
  user: 'Sample Account Executive, ANZ',
};

const text = (el) => (el ? el.textContent.trim() : '');

/**
 * Reads the header copy from the nav fragment (page metadata "Nav", default /enablement/bta-nav):
 *   section 1: a heading (title) and a paragraph (subtitle)
 *   section 2: the sample-data banner; leave the section out to hide the banner
 *   section 3: two paragraphs, the replay button label and the default user name
 * Anything missing falls back to the prototype's copy.
 */
async function readCopy() {
  const copy = { ...DEFAULTS };
  const path = getMetadata('nav') ? new URL(getMetadata('nav'), window.location).pathname : '/enablement/bta-nav';
  const fragment = await loadFragment(path).catch(() => null);
  if (!fragment) return copy;
  const sections = [...fragment.querySelectorAll(':scope > .section, :scope > div')];
  const [first, second, third] = sections;
  if (first) {
    copy.title = text(first.querySelector('h1, h2, h3, h4, h5, h6')) || copy.title;
    copy.subtitle = text(first.querySelector('p')) || copy.subtitle;
  }
  copy.banner = second ? [...second.querySelectorAll('p')].map(text).filter(Boolean).join(' ') : '';
  if (third) {
    const ps = [...third.querySelectorAll('p')].map(text);
    copy.replay = ps[0] || copy.replay;
    copy.user = ps[1] || copy.user;
  }
  return copy;
}

export default async function decorate(block) {
  const copy = await readCopy();
  const name = h('span', { class: 'who-name' });
  const avatar = h('span', { class: 'avatar', 'aria-hidden': 'true' });
  const setUser = (user) => {
    const u = String(user || '').trim();
    name.textContent = u || copy.user;
    avatar.textContent = u ? initials(u) : 'AE';
  };
  const intro = loadIntro();
  setUser(intro && intro.user);
  on(EVENTS.enter, (d) => setUser(d && d.user));

  const replay = h('button', { class: 'replay', type: 'button' }, copy.replay);
  replay.addEventListener('click', () => window.location.reload());

  // replaceChildren would turn a null into the text "null", so a missing banner is left out.
  block.replaceChildren(...[
    h(
      'div',
      { class: 'top' },
      h(
        'div',
        { class: 'wrap' },
        h('div', { class: 'logo', 'aria-hidden': 'true' }, 'A'),
        h('div', null, h('h1', { class: 'title' }, copy.title), h('div', { class: 'crumb' }, copy.subtitle)),
        h('div', { class: 'spacer' }),
        replay,
        h('div', { class: 'who' }, avatar, name),
      ),
    ),
    copy.banner ? h('div', { class: 'sample' }, h('div', { class: 'wrap' }, copy.banner)) : null,
  ].filter(Boolean));
  markLoaded(block);
}
