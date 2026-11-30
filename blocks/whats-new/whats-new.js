/**
 * What's new: a dated changelog for sellers, with "New" markers.
 *
 * Authored content model, one row per update (newest first):
 *   Cell 1: date, ISO format (2026-11-25)
 *   Cell 2: title (optionally a link), optional description <p>
 *   Cell 3 (optional): tag, e.g. "Sales play", "Pricing", "Product"
 *
 * An item is "New" when it is dated after the user's last visit to a page with
 * this block. On a first visit, items from the last FIRST_VISIT_DAYS count.
 * Last-visit is per browser (localStorage) for now.
 */

const SEEN_KEY = 'fr-whats-new-seen';
const FIRST_VISIT_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export function parseDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((text || '').trim());
  if (!m) return null;
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isNew(date, lastSeen, now = Date.now()) {
  if (!date) return false;
  const since = lastSeen ?? now - FIRST_VISIT_DAYS * DAY;
  return date.getTime() > since;
}

function readSeen() {
  try {
    const value = Number(localStorage.getItem(SEEN_KEY));
    return value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeSeen(ts) {
  try {
    localStorage.setItem(SEEN_KEY, String(ts));
  } catch {
    // ignore: storage unavailable
  }
}

const formatter = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function init(el) {
  const lastSeen = readSeen();
  const list = document.createElement('ol');
  list.className = 'wn-list';
  let newCount = 0;

  [...el.querySelectorAll(':scope > div')].forEach((row) => {
    const [dateCell, body, tagCell] = [...row.children];
    if (!body) return;
    const date = parseDate(dateCell?.textContent);

    const item = document.createElement('li');
    item.className = 'wn-item';

    const time = document.createElement('time');
    time.className = 'wn-date';
    if (date) {
      time.dateTime = date.toISOString().slice(0, 10);
      time.textContent = formatter.format(date);
    } else {
      time.textContent = dateCell?.textContent.trim() || '';
    }

    const content = document.createElement('div');
    content.className = 'wn-content';
    content.append(...body.childNodes);
    const firstChild = content.firstElementChild;
    if (firstChild) firstChild.classList.add('wn-title');

    const meta = document.createElement('div');
    meta.className = 'wn-meta';
    const tag = tagCell?.textContent.trim();
    if (tag) {
      const tagEl = document.createElement('span');
      tagEl.className = 'wn-tag';
      tagEl.textContent = tag;
      meta.append(tagEl);
    }
    if (isNew(date, lastSeen)) {
      newCount += 1;
      item.classList.add('is-new');
      const badge = document.createElement('span');
      badge.className = 'wn-badge';
      badge.textContent = 'New';
      meta.append(badge);
    }

    item.append(time, content, meta);
    list.append(item);
  });

  const summary = document.createElement('p');
  summary.className = 'wn-summary';
  summary.setAttribute('role', 'status');
  summary.textContent = newCount
    ? `${newCount} update${newCount === 1 ? '' : 's'} since your last visit`
    : 'You\u2019re all caught up';

  el.textContent = '';
  el.append(summary, list);
  writeSeen(Date.now());
}
