/*
 * BTA Objections: flip card for the objection of the day, the deck with seen ticks, and the bonus
 * objection unlocked by the van easter egg. Ported from prototype/sko-portal.html
 * (renderObjections, flip, renderObjectionsSoft).
 *
 * Block table (key | value, any order, keys ignore case): Heading, Data, plus optional label rows
 * that override the interface copy (see LABELS).
 *
 * Emits bta:pulse when an answer is revealed, so the skyline building pulses, and bta:select when
 * the "Likely at" account is chosen. Listens for bta:egg to deal the bonus objection.
 */
import { readBlockConfig } from '../../scripts/bta/config.js';
import loadData from '../../scripts/bta/data.js';
import renameAccounts from '../../scripts/bta/rename.js';
import {
  EVENTS, KEYS, emit, load, on, save, whenPortalReady,
} from '../../scripts/bta/state.js';
import { fill, h, labels, objectionOfDay } from '../../scripts/bta/portal.js';

const LABELS = {
  Heading: 'Be ready for the push back',
  'Today eyebrow': 'Objection of the day',
  'Other eyebrow': 'Objection',
  'Bonus eyebrow': 'Bonus objection',
  'Customer label': 'The customer says',
  'Reveal label': 'Reveal the answer',
  'Answer label': 'You say',
  'Show label': 'Show:',
  'Account text': 'Likely at {account}',
  'Back label': 'Flip back',
  'Deck label': 'The deck',
  'Today tag': 'Today',
  'Bonus tag': 'Bonus',
};

async function init(block, config) {
  const L = labels(config, LABELS);

  const [intro, raw] = await Promise.all([whenPortalReady(), loadData(config.data || '/enablement/data/bta.json')]);
  let data = renameAccounts(raw, intro && intro.names);
  const { objections, bonus } = data;
  if (!objections.length) {
    block.replaceChildren(h('h2', null, L.Heading));
    return;
  }

  const today = objectionOfDay(new Date(), objections.length);
  const S = { obj: today, flipped: false, bonus: false };
  const seen = () => load(KEYS.seen, []);
  const eggs = () => load(KEYS.eggs, []);
  const accountName = (id) => {
    const a = data.accounts.find((x) => x.id === id);
    return a ? a.name : null;
  };

  function render() {
    const seenList = seen();
    const o = S.bonus && bonus ? bonus : objections[S.obj];
    const name = o.account ? accountName(o.account) : null;
    let eyebrow = L['Other eyebrow'];
    if (S.bonus) eyebrow = L['Bonus eyebrow'];
    else if (S.obj === today) eyebrow = L['Today eyebrow'];
    const hidden = (front) => (front === S.flipped ? 'true' : null);
    const tab = (front) => (front === S.flipped ? '-1' : null);

    const items = objections.map((x, i) => {
      const isSeen = seenList.includes(i);
      return h(
        'button',
        { class: isSeen ? 'oi seen' : 'oi', 'data-obj': i, 'aria-current': !S.bonus && i === S.obj ? 'true' : null },
        h('span', { class: 'tick', 'aria-hidden': 'true' }, isSeen ? '✓' : ''),
        h('span', null, x.question, i === today ? h('span', { class: 'today' }, L['Today tag']) : null),
      );
    });
    if (bonus && eggs().includes('van')) {
      items.push(h(
        'button',
        { class: 'oi', 'data-obj': 'bonus', 'aria-current': S.bonus ? 'true' : null },
        h('span', { class: 'tick', 'aria-hidden': 'true' }, '*'),
        h('span', null, bonus.question, h('span', { class: 'today' }, L['Bonus tag'])),
      ));
    }

    block.replaceChildren(h(
      'div',
      { class: 'panel objs' },
      h(
        'div',
        { class: 'objs-left' },
        h('div', null, h('span', { class: 'eyebrow' }, eyebrow), h('h2', null, L.Heading)),
        h(
          'div',
          { class: S.flipped ? 'flip on' : 'flip' },
          h(
            'div',
            { class: 'flip-in' },
            h(
              'div',
              { class: 'face front', 'aria-hidden': hidden(true) },
              h('span', { class: 'lab' }, L['Customer label']),
              h('p', { class: 'q' }, o.question),
              h('div', { class: 'push' }, h('button', { class: 'btn', 'data-flip': '1', tabindex: tab(true) }, L['Reveal label'])),
            ),
            h(
              'div',
              { class: 'face back', 'aria-hidden': hidden(false) },
              h('span', { class: 'lab you' }, L['Answer label']),
              h('p', null, o.answer),
              h('p', { class: 'show' }, h('b', null, L['Show label']), ` ${o.show}`),
              h(
                'div',
                { class: 'push' },
                name ? h('span', null, fill(L['Account text'], { account: h('button', { class: 'link', 'data-goto': o.account, tabindex: tab(false) }, name) })) : null,
                h('button', { class: 'btn back', 'data-flip': '0', tabindex: tab(false) }, L['Back label']),
              ),
            ),
          ),
        ),
      ),
      h('div', { class: 'objs-right' }, h('span', { class: 'eyebrow' }, L['Deck label']), h('div', { class: 'olist' }, items)),
    ));
  }

  // Updates ticks and face visibility without rebuilding, so the flip animates.
  function renderSoft() {
    const seenList = seen();
    block.querySelectorAll('.oi[data-obj]').forEach((b) => {
      if (b.dataset.obj === 'bonus') return;
      const isSeen = seenList.includes(Number(b.dataset.obj));
      b.classList.toggle('seen', isSeen);
      b.querySelector('.tick').textContent = isSeen ? '✓' : '';
    });
    const front = block.querySelector('.face.front');
    const back = block.querySelector('.face.back');
    front.setAttribute('aria-hidden', String(S.flipped));
    front.querySelectorAll('button').forEach((x) => { x.tabIndex = S.flipped ? -1 : 0; });
    back.setAttribute('aria-hidden', String(!S.flipped));
    back.querySelectorAll('button').forEach((x) => { x.tabIndex = S.flipped ? 0 : -1; });
  }

  function flip(open) {
    S.flipped = open;
    if (open && !S.bonus) {
      const s = seen();
      if (!s.includes(S.obj)) save(KEYS.seen, [...s, S.obj]);
      const { account } = objections[S.obj];
      if (account) emit(EVENTS.pulse, { accountId: account });
    }
    block.querySelector('.flip').classList.toggle('on', open);
    renderSoft();
    // Keep keyboard focus on the visible face.
    const target = block.querySelector(open ? '.face.back .btn.back' : '.face.front .btn');
    if (target && block.contains(document.activeElement)) target.focus({ preventScroll: true });
  }

  block.addEventListener('click', (e) => {
    const t = e.target.closest('[data-flip],[data-goto],[data-obj]');
    if (!t) return;
    if (t.dataset.flip !== undefined) flip(t.dataset.flip === '1');
    else if (t.dataset.goto) emit(EVENTS.select, { accountId: t.dataset.goto, source: 'objections' });
    else {
      if (t.dataset.obj === 'bonus') S.bonus = true;
      else {
        S.bonus = false;
        S.obj = Number(t.dataset.obj);
      }
      S.flipped = false;
      render();
      const again = block.querySelector(`[data-obj="${t.dataset.obj}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  });

  on(EVENTS.enter, (d) => {
    data = renameAccounts(raw, d && d.names);
    render();
  });
  // The van easter egg in the skyline deals the bonus objection, as the prototype's vanEgg() does.
  on(EVENTS.egg, (d) => {
    if (!d || d.id !== 'van' || !bonus) return;
    S.bonus = true;
    S.flipped = false;
    render();
  });

  render();
}

/*
 * Returns at once so the section shows and the next sections load; the block waits for the portal
 * in the background. EDS keeps a section hidden until its blocks decorate, so waiting here for the
 * intro would hold back every section after this one.
 */
export default function decorate(block) {
  const config = readBlockConfig(block);
  block.id = 'objections';
  block.replaceChildren();
  init(block, config).catch((err) => {
    // eslint-disable-next-line no-console
    console.error('bta-objections failed', err);
  });
}
