/**
 * Resource library: category tabs, area / level filters, a short list that expands, and a
 * detail dialog per resource.
 *
 * Authored content model:
 *   Optional settings rows (two cells):
 *     Source     | link to a sheet (.json) holding the resources
 *     Categories | comma-separated tab order (default: order of first use)
 *     Areas      | comma-separated filter order
 *     Levels     | comma-separated filter order
 *     Show       | rows shown before "Show more" (default 4)
 *   Or inline: a header row followed by one row per resource.
 *   Columns (sheet or inline, any order): Title, Category, Type, Area, Level, Sharing,
 *   Source, Status, Link, Description.
 *
 * The section heading right before the block moves into the block header next to the count.
 */
import lineIcon from '../../scripts/utils/line-icons.js';

const SETTINGS = ['source', 'categories', 'areas', 'levels', 'show'];
const COLUMNS = ['title', 'category', 'type', 'area', 'level', 'sharing', 'source', 'status', 'link', 'description'];
const ALL = '';

const CATEGORY_ICONS = [
  [/demo|video/i, 'circle-play'],
  [/update|release|news|launch/i, 'megaphone'],
  [/proof|stor|case/i, 'badge-check'],
  [/tech|implement|guid/i, 'wrench'],
  [/pitch|discover|deck/i, 'presentation'],
  [/portfolio|product|learn/i, 'book-open'],
];

const categoryIcon = (name) => CATEGORY_ICONS.find(([re]) => re.test(name))?.[1] || 'file-text';
const splitList = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);

function normalize(record) {
  const item = {};
  Object.entries(record).forEach(([key, value]) => {
    const k = key.trim().toLowerCase();
    if (COLUMNS.includes(k)) item[k] = String(value ?? '').trim();
  });
  return item.title ? item : null;
}

async function fetchSheet(href) {
  try {
    const url = new URL(href, window.location.href);
    if (!url.pathname.endsWith('.json')) url.pathname += '.json';
    url.searchParams.set('limit', '1000');
    const resp = await fetch(url.pathname + url.search);
    if (!resp.ok) return [];
    const json = await resp.json();
    const rows = Array.isArray(json.data) ? json.data : json[json[':names']?.[0]]?.data || [];
    return rows.map(normalize).filter(Boolean);
  } catch {
    return [];
  }
}

function readBlock(el) {
  const settings = {};
  const items = [];
  let header;
  [...el.querySelectorAll(':scope > div')].forEach((row) => {
    const cells = [...row.children];
    const texts = cells.map((c) => c.textContent.trim());
    const key = texts[0]?.toLowerCase();
    if (!header && cells.length === 2 && SETTINGS.includes(key)) {
      settings[key] = cells[1].querySelector('a')?.getAttribute('href') || texts[1];
      return;
    }
    if (!header) {
      if (texts.some((t) => t.toLowerCase() === 'title')) header = texts.map((t) => t.toLowerCase());
      return;
    }
    const record = {};
    header.forEach((col, i) => {
      record[col] = col === 'link'
        ? cells[i]?.querySelector('a')?.href || texts[i]
        : texts[i];
    });
    const item = normalize(record);
    if (item) items.push(item);
  });
  return { settings, items };
}

function ordered(preferred, values) {
  const seen = [...new Set(values.filter(Boolean))];
  const list = preferred ? splitList(preferred) : [];
  return [...list, ...seen.filter((v) => !list.includes(v))];
}

function el$(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function option(value, label) {
  const opt = document.createElement('option');
  opt.value = value;
  opt.textContent = label;
  return opt;
}

function externalLink(href, label) {
  const a = el$('a', 'rl-button rl-open', label);
  a.href = href;
  if (new URL(href, window.location.href).origin !== window.location.origin) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  a.append(lineIcon('arrow-up-right'));
  return a;
}

let uid = 0;

export default async function init(el) {
  const { settings, items: inline } = readBlock(el);
  const items = settings.source ? await fetchSheet(settings.source) : inline;
  uid += 1;
  const id = `rl-${uid}`;

  const categories = ordered(settings.categories, items.map((i) => i.category));
  const areas = ordered(settings.areas, items.map((i) => i.area));
  const levels = ordered(settings.levels, items.map((i) => i.level));
  const initialCount = Number.parseInt(settings.show, 10) || 4;
  const state = { category: categories[0] || ALL, area: ALL, level: ALL, expanded: false };

  // Head: pull in the section heading that introduces the block
  const head = el$('div', 'rl-head');
  const prev = el.parentElement?.previousElementSibling;
  const heading = prev?.classList.contains('default-content')
    ? [...prev.querySelectorAll('h2, h3')].at(-1) : null;
  if (heading && heading === prev.lastElementChild) {
    head.append(heading);
    if (!prev.children.length) prev.remove();
  }
  const count = el$('p', 'rl-count');
  count.setAttribute('role', 'status');
  head.append(count);

  const catalog = el$('div', 'rl-catalog');

  const tabs = el$('div', 'rl-categories');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Resource category');
  const tabButtons = categories.map((category) => {
    const btn = el$('button', 'rl-category', category);
    btn.type = 'button';
    btn.dataset.category = category;
    btn.addEventListener('click', () => {
      Object.assign(state, { category, expanded: false });
      // eslint-disable-next-line no-use-before-define
      render();
    });
    return btn;
  });
  tabs.append(...tabButtons);

  const refine = el$('details', 'rl-refine');
  const summary = el$('summary');
  const controls = el$('div', 'rl-controls');
  const makeSelect = (label, allLabel, values, key) => {
    const wrap = el$('label', 'rl-control', label);
    const select = el$('select');
    select.id = `${id}-${key}`;
    select.append(option(ALL, allLabel), ...values.map((v) => option(v, v)));
    select.addEventListener('change', () => {
      Object.assign(state, { [key]: select.value, expanded: false });
      // eslint-disable-next-line no-use-before-define
      render();
    });
    wrap.append(select);
    return { wrap, select };
  };
  const area = makeSelect('Portfolio area', 'All areas', areas, 'area');
  const level = makeSelect('Play level', 'All levels', levels, 'level');
  const reset = el$('button', 'rl-button rl-reset', 'Reset filters');
  reset.type = 'button';
  reset.addEventListener('click', () => {
    Object.assign(state, { area: ALL, level: ALL, expanded: false });
    // eslint-disable-next-line no-use-before-define
    render();
    area.select.focus({ preventScroll: true });
  });
  controls.append(area.wrap);
  if (levels.length) controls.append(level.wrap);
  controls.append(reset);
  refine.append(summary, controls);
  const filterHint = levels.length ? 'Filter by portfolio area or play level' : 'Filter by portfolio area';

  const rows = el$('div', 'rl-rows');
  const empty = el$('p', 'rl-empty', 'No resources match these filters. Try another category or reset the filters.');
  const more = el$('button', 'rl-button rl-more', 'Show more');
  more.type = 'button';
  more.append(lineIcon('arrow-down'));

  // Detail dialog
  const dialog = el$('dialog', 'rl-dialog');
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  const dHead = el$('div', 'rl-dialog-head');
  const dTitleWrap = el$('div');
  const dKicker = el$('p', 'rl-kicker');
  const dTitle = el$('h2');
  dTitle.id = `${id}-title`;
  dTitleWrap.append(dKicker, dTitle);
  const close = el$('button', 'rl-button rl-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close resource details');
  close.append(lineIcon('x'));
  close.addEventListener('click', () => dialog.close());
  dHead.append(dTitleWrap, close);
  const dBody = el$('div', 'rl-dialog-body');
  dialog.append(dHead, dBody);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  let lastTrigger;
  dialog.addEventListener('close', () => lastTrigger?.focus({ preventScroll: true }));

  function browse() {
    el.scrollIntoView({ block: 'start' });
    tabs.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  function showDetail(item, trigger) {
    dKicker.textContent = item.type || item.category;
    dTitle.textContent = item.name || item.title;
    const desc = el$('p', null, item.description);
    const dl = el$('dl');
    [['Portfolio area', item.area], ['Play level', item.level], ['Sharing', item.sharing],
      ['Release status', item.status], ['Source', item.source]]
      .filter(([, v]) => v)
      .forEach(([k, v]) => dl.append(el$('dt', null, k), el$('dd', null, v)));
    const actions = el$('div', 'rl-dialog-actions');
    const children = [];
    if (item.description) children.push(desc);
    if (dl.children.length) children.push(dl);
    if (item.link) {
      actions.append(externalLink(item.link, item.source ? `Open in ${item.source}` : 'Open resource'));
    } else {
      children.push(el$('p', 'rl-dialog-note', 'Example asset. Add the verified source link before launch.'));
    }
    const related = el$('button', 'rl-button', 'Browse related resources');
    related.type = 'button';
    related.append(lineIcon('chevron-right'));
    related.addEventListener('click', () => {
      state.category = item.category;
      state.area = item.area || ALL;
      state.level = item.level || ALL;
      state.expanded = true;
      refine.open = true;
      lastTrigger = undefined;
      dialog.close();
      // eslint-disable-next-line no-use-before-define
      render();
      browse();
    });
    actions.append(related);
    children.push(actions);
    dBody.replaceChildren(...children);
    lastTrigger = trigger;
    dialog.showModal();
    close.focus();
  }

  function row(item) {
    const btn = el$('button', 'rl-row');
    btn.type = 'button';
    const icon = el$('span', 'rl-icon');
    icon.append(lineIcon(categoryIcon(item.category)));
    const main = el$('span', 'rl-row-main');
    const meta = el$('span', 'rl-row-meta', [item.type, item.level || item.source, item.sharing].filter(Boolean).join(' · '));
    if (item.status) {
      if (meta.textContent) meta.append(' · ');
      meta.append(el$('span', 'rl-row-state', item.status));
    }
    main.append(el$('span', 'rl-row-title', item.title), meta);
    btn.append(icon, main, lineIcon('chevron-right'));
    btn.addEventListener('click', () => showDetail(item, btn));
    return btn;
  }

  function render() {
    const matches = items.filter((item) => (!state.category || item.category === state.category)
      && (!state.area || item.area === state.area)
      && (!state.level || item.level === state.level));
    const visible = state.expanded ? matches : matches.slice(0, initialCount);
    rows.replaceChildren(...visible.map(row));
    const noun = matches.length === 1 ? 'resource' : 'resources';
    count.textContent = visible.length === matches.length
      ? `${matches.length} ${noun}`
      : `${visible.length} of ${matches.length} ${noun}`;
    empty.hidden = matches.length > 0;
    more.hidden = visible.length >= matches.length;
    const filtered = state.area || state.level;
    reset.hidden = !filtered;
    summary.textContent = filtered ? [state.area, state.level].filter(Boolean).join(' · ') : filterHint;
    area.select.value = state.area;
    level.select.value = state.level;
    tabButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === state.category)));
  }

  more.addEventListener('click', () => {
    state.expanded = true;
    render();
    rows.children[initialCount]?.focus();
  });

  catalog.append(tabs);
  if (areas.length || levels.length) catalog.append(refine);
  catalog.append(rows, empty, more);
  el.id = el.id || 'resources';
  el.replaceChildren(head, catalog, dialog);
  render();
}
