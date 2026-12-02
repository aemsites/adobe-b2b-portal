/**
 * Advent calendar: a grid of doors, one per day. Doors up to today can be
 * opened; each opens a dialog with the authored content for that day.
 *
 * DA authoring (two-column table):
 *   advent-calendar
 *   Year  | 2026            (optional, default: current year)
 *   Month | 12              (optional, default: 12 / December)
 *   1     | ### Title, text, image, links …
 *   2     | …
 *   …
 *   24    | …
 * The first image in a door's content also peeks out once the door is open.
 *
 * Opened doors are remembered per browser (localStorage, per page path).
 * `?advent-date=2026-12-24` overrides "today" for previewing; `#day-5` opens
 * that door on load when it is unlocked.
 *
 * For fun: holiday characters peek out of closed doors now and then, and
 * Rudolph pulls Santa's sleigh across the page (both off for reduced motion).
 */

import { CHARACTERS, SLEIGH } from './characters.js';

const LOCK_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="9" width="12" height="8.5" rx="1.5"/><path d="M6.75 9V6.5a3.25 3.25 0 0 1 6.5 0V9"/></svg>';
const CLOSE_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m5 5 10 10M15 5 5 15"/></svg>';
const PREV_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m12 4-6 6 6 6"/></svg>';
const NEXT_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m8 4 6 6-6 6"/></svg>';
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 1.5 14.6 9l7.9.2-6.3 4.8 2.3 7.6L12 17.1l-6.5 4.5 2.3-7.6L1.5 9.2 9.4 9z"/></svg>';

// Shuffled like a real calendar; sizes give the grid some rhythm (8 × 4 on desktop).
const ORDER = [
  7, 15, 1, 22, 10, 4, 18, 12, 24, 3, 20, 8, 14, 2, 17, 23, 6, 11, 19, 5, 13, 21, 9, 16,
];
const SIZES = {
  24: 'big', 6: 'wide', 13: 'wide', 19: 'wide', 1: 'tall', 17: 'tall',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const DAY_MS = 86400000;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function getToday() {
  const param = new URLSearchParams(window.location.search).get('advent-date');
  const match = param?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const now = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function readOpened(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

function parseRows(block) {
  const config = {};
  const doors = [];
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!keyCell) return;
    const key = keyCell.textContent.trim().toLowerCase();
    const day = Number.parseInt(key, 10);
    if (String(day) === key && day > 0 && day <= 31) {
      const content = document.createElement('div');
      content.className = 'ac-content';
      if (valueCell) content.append(...valueCell.childNodes);
      doors.push({ day, content });
    } else if (valueCell) {
      config[key] = valueCell.textContent.trim();
    }
  });
  doors.sort((a, b) => a.day - b.day);
  return { config, doors };
}

function orderDoors(doors) {
  if (doors.length !== 24) return doors;
  const byDay = new Map(doors.map((d) => [d.day, d]));
  return ORDER.map((day) => byDay.get(day)).filter(Boolean);
}

function snow(count) {
  const layer = document.createElement('div');
  layer.className = 'ac-snow';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i += 1) {
    const flake = document.createElement('span');
    const size = 2 + Math.random() * 4;
    flake.style.cssText = `--x:${Math.random() * 100}%;--s:${size}px;--d:${9 + Math.random() * 10}s;--delay:${-Math.random() * 19}s;--drift:${(Math.random() - 0.5) * 80}px;--o:${0.3 + Math.random() * 0.55}`;
    layer.append(flake);
  }
  return layer;
}

function burst(origin) {
  if (reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'ac-burst';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i += 1) {
    const bit = document.createElement('span');
    const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
    const dist = 60 + Math.random() * 70;
    bit.style.cssText = `--tx:${Math.cos(angle) * dist}px;--ty:${Math.sin(angle) * dist}px;--r:${Math.random() * 360}deg;--c:${i % 3}`;
    layer.append(bit);
  }
  origin.append(layer);
  setTimeout(() => layer.remove(), 1100);
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (min, max) => min + Math.random() * (max - min);
const GREETINGS = ['Psst!', 'Ho ho ho!', 'Not yet…', 'Peekaboo!', 'Shhh!', 'Hi there!', 'Jingle!'];

/** Every few seconds a character peeks over or out of a random closed door. */
function startPeekers(grid) {
  const peek = () => {
    const doors = [...grid.querySelectorAll('.ac-door:not(.is-open):not(.is-peeking)')]
      .filter((li) => {
        const r = li.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight;
      });
    if (document.hidden || !doors.length) return;
    const li = pick(doors);
    const side = !li.classList.contains('is-locked') && Math.random() < 0.5;
    const el = document.createElement('div');
    el.className = `ac-peeker ac-peek-${side ? 'side' : 'top'}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<span class="ac-peeker-char">${pick(CHARACTERS)}</span>`;
    if (!side && Math.random() < 0.6) {
      el.insertAdjacentHTML('beforeend', `<span class="ac-bubble">${pick(GREETINGS)}</span>`);
    }
    (side ? li.querySelector('.ac-behind') : li).append(el);
    li.classList.add('is-peeking', side ? 'is-ajar' : 'is-peeking-top');
    el.addEventListener('animationend', (e) => {
      if (!e.target.classList.contains('ac-peeker-char')) return;
      el.remove();
      li.classList.remove('is-peeking', 'is-ajar', 'is-peeking-top');
    });
  };
  const loop = () => {
    peek();
    setTimeout(loop, between(2600, 5200));
  };
  setTimeout(loop, 1400);
}

/** Rudolph and Santa fly across the stage every 20–30 seconds. */
function startFlyover(stage) {
  const sky = document.createElement('div');
  sky.className = 'ac-sky';
  sky.setAttribute('aria-hidden', 'true');
  const trail = Array.from({ length: 7 }, (_, i) => `<span style="--t:${i}"></span>`).join('');
  sky.innerHTML = `<div class="ac-flyer"><div class="ac-flyer-bob"><span class="ac-trail">${trail}</span>${SLEIGH}</div></div>`;
  stage.prepend(sky);
  const flyer = sky.firstElementChild;
  const fly = () => {
    if (!document.hidden) {
      flyer.style.setProperty('--y', `${Math.round(between(4, 55))}%`);
      flyer.classList.remove('is-flying');
      flyer.getBoundingClientRect();
      flyer.classList.add('is-flying');
    }
    setTimeout(fly, between(20000, 30000));
  };
  flyer.addEventListener('animationend', (e) => {
    if (e.target === flyer) flyer.classList.remove('is-flying');
  });
  setTimeout(fly, 3000);
}

function buildDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'ac-dialog';
  dialog.innerHTML = `
    <div class="ac-dialog-inner">
      <button type="button" class="ac-close" aria-label="Close">${CLOSE_SVG}</button>
      <div class="ac-dialog-head">
        <span class="ac-dialog-day" aria-hidden="true"></span>
        <p class="ac-dialog-date"></p>
      </div>
      <div class="ac-dialog-body"></div>
      <div class="ac-dialog-foot">
        <button type="button" class="ac-nav ac-prev">${PREV_SVG}<span>Previous</span></button>
        <button type="button" class="ac-nav ac-next"><span>Next</span>${NEXT_SVG}</button>
      </div>
    </div>`;
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.querySelector('.ac-close').addEventListener('click', () => dialog.close());
  return dialog;
}

function buildStatus(doors, today) {
  const status = document.createElement('div');
  status.className = 'ac-status';
  const count = document.createElement('p');
  count.className = 'ac-count';
  const progress = document.createElement('div');
  progress.className = 'ac-progress';
  progress.setAttribute('role', 'progressbar');
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', String(doors.length));
  progress.innerHTML = '<span></span>';
  const countdown = document.createElement('p');
  countdown.className = 'ac-countdown';
  const toFirst = Math.round((doors[0].date - today) / DAY_MS);
  const toLast = Math.round((doors[doors.length - 1].date - today) / DAY_MS);
  if (toFirst > 0) {
    countdown.innerHTML = `First door opens in <strong>${plural(toFirst, 'day')}</strong>`;
  } else if (toLast > 0) {
    countdown.innerHTML = `<strong>${plural(toLast, 'day')}</strong> to go`;
  } else {
    countdown.innerHTML = '<strong>All doors are open</strong>';
  }
  status.append(count, progress, countdown);

  const update = (n) => {
    count.innerHTML = `<strong>${n}</strong> of ${doors.length} doors opened`;
    progress.setAttribute('aria-valuenow', String(n));
    progress.setAttribute('aria-label', `${n} of ${doors.length} doors opened`);
    progress.style.setProperty('--p', `${(n / doors.length) * 100}%`);
  };
  return { status, update };
}

export default function init(el) {
  const { config, doors } = parseRows(el);
  if (!doors.length) return;

  const today = getToday();
  const year = Number.parseInt(config.year, 10) || today.getFullYear();
  const monthNum = Number.parseInt(config.month, 10);
  const month = monthNum >= 1 && monthNum <= 12 ? monthNum - 1 : 11;
  const monthName = MONTHS[month];
  const storeKey = `advent-calendar:${window.location.pathname}`;
  const opened = readOpened(storeKey);
  const save = () => {
    try {
      localStorage.setItem(storeKey, JSON.stringify([...opened]));
    } catch { /* private mode */ }
  };

  doors.forEach((door) => {
    door.date = new Date(year, month, door.day);
    door.unlocked = door.date <= today;
    door.isToday = door.date.getTime() === today.getTime();
  });
  const unlocked = doors.filter((d) => d.unlocked);
  const { status, update } = buildStatus(doors, today);
  const updateStatus = () => update(doors.filter((d) => opened.has(d.day)).length);

  const grid = document.createElement('ol');
  grid.className = 'ac-grid';
  if (doors.length === 24) grid.classList.add('ac-grid-24');

  const dialog = buildDialog();
  const dBody = dialog.querySelector('.ac-dialog-body');
  const dDay = dialog.querySelector('.ac-dialog-day');
  const dDate = dialog.querySelector('.ac-dialog-date');
  const dPrev = dialog.querySelector('.ac-prev');
  const dNext = dialog.querySelector('.ac-next');
  let current = null;

  const stash = () => {
    if (!current) return;
    current.content.hidden = true;
    current.store.append(current.content);
  };

  const show = (door) => {
    stash();
    current = door;
    door.content.hidden = false;
    dBody.replaceChildren(door.content);
    dDay.textContent = door.day;
    dDate.textContent = `${monthName} ${door.day}${door.isToday ? ' · Today' : ''}`;
    const heading = door.content.querySelector('h1, h2, h3, h4, h5, h6');
    dialog.setAttribute('aria-label', heading ? heading.textContent.trim() : `${monthName} ${door.day}`);
    const idx = unlocked.indexOf(door);
    dPrev.disabled = idx <= 0;
    dNext.disabled = idx === unlocked.length - 1;
    dBody.scrollTop = 0;
    window.history.replaceState(null, '', `#day-${door.day}`);
  };

  const openDoor = (door, { animate = true } = {}) => {
    const first = !opened.has(door.day);
    opened.add(door.day);
    save();
    updateStatus();
    door.li.classList.add('is-open');
    door.button.setAttribute('aria-label', `${monthName} ${door.day}, opened. Show surprise`);
    const delay = first && animate && !reducedMotion() ? 520 : 0;
    if (first && animate) burst(door.li);
    setTimeout(() => {
      show(door);
      if (!dialog.open) dialog.showModal();
    }, delay);
  };

  dPrev.addEventListener('click', () => {
    const door = unlocked[unlocked.indexOf(current) - 1];
    if (door) openDoor(door, { animate: false });
  });
  dNext.addEventListener('click', () => {
    const door = unlocked[unlocked.indexOf(current) + 1];
    if (door) openDoor(door, { animate: false });
  });
  dialog.addEventListener('close', () => {
    const last = current;
    stash();
    current = null;
    last?.button.focus({ preventScroll: true });
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  });

  orderDoors(doors).forEach((door, i) => {
    const li = document.createElement('li');
    li.className = `ac-door ac-tone-${i % 4}`;
    if (SIZES[door.day] && doors.length === 24) li.classList.add(`ac-${SIZES[door.day]}`);
    li.classList.toggle('is-locked', !door.unlocked);
    li.classList.toggle('is-today', door.isToday);
    li.classList.toggle('is-open', door.unlocked && opened.has(door.day));
    li.style.setProperty('--i', i);

    const behind = document.createElement('div');
    behind.className = 'ac-behind';
    const pic = door.content.querySelector('picture') || door.content.querySelector('img');
    if (pic && door.unlocked) {
      const peek = pic.cloneNode(true);
      const imgs = peek.tagName === 'IMG' ? [peek] : [...peek.querySelectorAll('img')];
      imgs.forEach((img) => { img.alt = ''; img.loading = 'lazy'; });
      behind.append(peek);
    } else if (door.unlocked) {
      behind.innerHTML = `<span class="ac-friend">${CHARACTERS[door.day % CHARACTERS.length]}</span>`;
    } else {
      behind.innerHTML = `<span class="ac-star">${STAR_SVG}</span>`;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ac-leaf';
    const dateLabel = `${monthName} ${door.day}`;
    button.innerHTML = `<span class="ac-num">${door.day}</span>${door.isToday ? '<span class="ac-today">Today</span>' : ''}<span class="ac-lock">${LOCK_SVG}</span>`;
    if (door.unlocked) {
      button.setAttribute('aria-label', opened.has(door.day)
        ? `${dateLabel}, opened. Show surprise` : `${dateLabel}, open door`);
      button.addEventListener('click', () => openDoor(door));
      // An open door swings away (no pointer events), so its revealed slot takes the click.
      behind.addEventListener('click', () => openDoor(door));
    } else {
      const hint = `Opens in ${plural(Math.round((door.date - today) / DAY_MS), 'day')}`;
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-label', `${dateLabel}, locked. ${hint}`);
      button.dataset.hint = hint;
      button.addEventListener('click', () => {
        li.classList.remove('is-shaking');
        // Force a reflow so the shake restarts on repeated clicks.
        li.getBoundingClientRect();
        li.classList.add('is-shaking');
      });
      li.addEventListener('animationend', () => li.classList.remove('is-shaking'));
    }

    const store = document.createElement('div');
    store.className = 'ac-store';
    store.hidden = true;
    door.content.hidden = true;
    store.append(door.content);

    li.append(behind, button, store);
    Object.assign(door, { li, button, store });
    grid.append(li);
  });

  updateStatus();

  const stage = document.createElement('div');
  stage.className = 'ac-stage';
  stage.append(snow(42), status, grid);
  el.replaceChildren(stage, dialog);
  if (!reducedMotion()) {
    startPeekers(grid);
    startFlyover(stage);
  }

  const fromHash = window.location.hash.match(/^#day-(\d+)$/);
  const target = fromHash && unlocked.find((d) => d.day === +fromHash[1]);
  if (target) openDoor(target, { animate: false });
}
