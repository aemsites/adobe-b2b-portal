/*
 * BTA Intro: act 1. A full-screen overlay with the landing card (trailer, neon lockup, sign-in),
 * background music, the three-round street game and the naming dialog. Entering hands the game
 * result to the portal blocks through state.enterPortal() (bta:enter), crossfades away, disposes
 * its WebGL renderer and removes itself.
 * Ported from prototype/sko-portal.html (the intro script). Keep the order of object creation and
 * random calls: the seeded test mode compares it pixel for pixel.
 *
 * Block table (key | value, any order, keys ignore case): Eyebrow, Title, Year, Subtitle, Intro,
 * Trailer (link to an mp4), Poster (image), Music (link, optional), Music volume,
 * Unlock points, Idle delay, Data, plus optional label rows that override the interface copy (see
 * LABELS).
 *
 * Loading: the card and poster render while the page loads (the poster is the LCP element). The
 * trailer, Three.js and the game start once the poster has loaded. Signing in works before then,
 * and without WebGL the game is skipped and the naming dialog shows straight away.
 */
import { toClassName, markLoaded, getSession, loginAndReturn } from '../../scripts/bta/config.js';
import loadData from '../../scripts/bta/data.js';
import loadThree, { hasWebGL } from '../../scripts/bta/three.js';
import { createCity, damp, footprint, startLoop } from '../../scripts/bta/city.js';
import StreetKit, { ROUND_COLORS } from '../../scripts/bta/street-kit.js';
import { addScene, random, testMode } from '../../scripts/bta/test-mode.js';
import {
  KEYS, enterPortal, load, loadIntro, save, setIntroOpen,
} from '../../scripts/bta/state.js';
import { fill, h, labels } from '../../scripts/bta/portal.js';

const DEFAULT_MUSIC = '/assets/bta/brandtheft-mix.mp3';
const RC = ['#6fd6ff', '#c3a2ff', '#ffd36e'];

const LABELS = {
  Eyebrow: 'Sales kickoff',
  Title: 'Brand Theft Auto',
  Year: '2027',
  Subtitle: 'Welcome to your account city',
  Intro: 'Rivals are stealing your customers. Six brands on this street are hard to find, easy to ignore and rarely chosen. Press Start and win them back in three rounds.',
  'Dialog label': 'Brand Theft Auto',
  'Sign-in button': 'Start',
  'Skip button': 'Skip to my portal',
  'Exit button': 'Exit to portal',
  'Sound on': 'Sound on',
  'Sound off': 'Sound off',
  'Sound on description': 'Play the trailer with sound',
  'Sound off description': 'Mute the trailer',
  'Music on': 'Music on',
  'Music off': 'Music off',
  'Music on description': 'Turn music off',
  'Music off description': 'Turn music on',
  'Tactics label': 'Tactics',
  'Tactics heading': 'Tactics for {round}',
  Hint: 'There are no bad moves, but some tactics pull a much bigger crowd. Drag one onto a building, or tap a tactic and then a building. Keys 1 to 6 work too. Each tactic works once per building.',
  'Drag hint': 'Drag me',
  'Progress count': '{count} of {need}',
  'Progress need': '{progress} impact points to unlock the next round',
  'Progress done count': '{count} impact points.',
  'Progress done': '{progress} Keep going for a bigger crowd, or move on.',
  'Next round': 'Next round: {round}',
  'Name button': 'Name your accounts',
  Uses: '{impact}, on {n} of {total}',
  Watching: 'Watching',
  Inside: 'Went inside',
  Bags: 'Shopping bags',
  'Tag watching': '{n} watching',
  'Tag inside': '{n} went in',
  'Tag bags': '{n} bags',
  'Welcome toast': 'Hi {user}. Drag a tactic from the left onto any building.',
  'Idle toast': 'Grab any tactic on the left and drop it on a building.',
  'Selected toast': '{tactic} selected. Tap a building to add it.',
  'Pick first toast': 'Pick a tactic on the left first, then tap a building.',
  'Drop toast': 'Drop it right on a building.',
  'Again toast': 'That one is already on this building. Try a different building.',
  'Round toast': '{round}. New tactics are on the left.',
  'Placed toast': '{impact} {tactic} added. {message}',
  'Strong message': '{done} That one really moved the crowd.',
  'Small message': 'A few more people react. A stronger tactic would pull a bigger crowd.',
  'Naming eyebrow': 'All three rounds done',
  'Naming title': 'Your street is busy',
  'Naming text': 'Seen, preferred, chosen. Now tell us which accounts these buildings are.',
  'Namer label': 'Name your accounts',
  'Namer eyebrow': 'Last step',
  'Namer title': 'Name your accounts',
  Summary: '{points} impact points. {watch} watching, {inside} went inside and {bags} left with shopping bags.',
  'Namer text': 'Type the account each numbered building stands for. Leave any blank to keep the sample name.',
  'Building label': 'Building {n}',
  'Enter button': 'Enter the portal',
  'Sample button': 'Use sample names',
  'Naming toast': 'Type a name and watch it land on the building.',
};

/* tactic icons: a fixed in-code map, unknown keys fall back to the star */
const svg = (p) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  doc: svg('<path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6M9 14h6M9 18h4"/>'),
  check: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'),
  bolt: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
  star: svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
  tag: svg('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.5"/>'),
  bag: svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  megaphone: svg('<path d="M3 10v4h4l8 5V5L7 10z"/><path d="M19 9a4 4 0 0 1 0 6"/>'),
  scale: svg('<path d="M12 3v18M5 21h14M6 7h12"/><path d="M6 7l-3 7h6zM18 7l-3 7h6z"/>'),
  percent: svg('<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>'),
  brush: svg('<path d="M14 4l6 6-8 8-6-6z"/><path d="M6 12l-3 8 8-3"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  gift: svg('<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14"/><path d="M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/>'),
  mail: svg('<path d="M3 5h18v14H3z"/><path d="M3 6l9 7 9-7"/>'),
};

/** The icon for a key, built from the in-code map only. */
function icon(key) {
  const t = document.createElement('template');
  t.innerHTML = ICON[key] || ICON.star;
  return t.content.firstChild;
}

const fmt = (x) => (Math.round(x * 10) / 10).toString();
const text = (template, values) => fill(template, values).join('');

/** Reads key | value rows; keys are class-name style ("Sign-in note" becomes "sign-in-note"). */
function readRows(block) {
  const rows = {};
  [...block.children].forEach((row) => {
    const [k, v] = row.children;
    if (k && v) rows[toClassName(k.textContent)] = v;
  });
  return rows;
}

/** A usable link from a cell, or null for empty and placeholder ("#") links. */
function linkOf(cell) {
  const a = cell && cell.querySelector('a[href]');
  if (!a) return null;
  const raw = a.getAttribute('href');
  if (!raw || raw.startsWith('#')) return null;
  return a.href;
}

function numberOf(cell, fallback) {
  const n = parseFloat(cell ? cell.textContent : '');
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function decorateIntro(block) {
  const rows = readRows(block);
  const config = {};
  Object.keys(rows).forEach((k) => { config[k] = rows[k].textContent.trim(); });
  const L = labels(config, LABELS);
  const T = testMode();
  const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const trailer = linkOf(rows.trailer);
  const skipTo = linkOf(rows['skip-link']) || config['skip-link'] || '/adobe/portal';
  const musicSrc = linkOf(rows.music) || DEFAULT_MUSIC;
  const VOL = Math.min(1, numberOf(rows['music-volume'], 0.22));
  const NEED = numberOf(rows['unlock-points'], 5);
  const IDLE = numberOf(rows['idle-delay'], 4.5) * 1000;
  const posterPicture = rows.poster && rows.poster.querySelector('picture');
  const posterImg = posterPicture && posterPicture.querySelector('img');
  if (posterImg) {
    posterImg.loading = 'eager';
    posterImg.fetchPriority = 'high';
    posterImg.alt = '';
    posterImg.classList.add('poster');
  }

  /* ---------- landing card ---------- */
  const vid = h('video', { id: 'introVid', muted: true, loop: true, playsinline: true, preload: 'auto' });
  vid.muted = true;
  const soundLabel = h('span', { class: 'vl' }, L['Sound on']);
  const vSound = h('button', { type: 'button', class: 'vsound', id: 'vSound', 'aria-pressed': 'false' }, h('span', { 'aria-hidden': 'true' }, '♪'), ' ', soundLabel);
  const sb = h('button', { class: 'btn-p', id: 'signBtn', type: 'submit' }, L['Sign-in button']);
  const skip = h('button', { class: 'btn-g', type: 'button', id: 'gskip' }, L['Skip button']);
  const form = h(
    'form',
    { class: 'card', id: 'signForm' },
    h('div', { class: 'cardvid' }, posterPicture || null, trailer ? vid : null, trailer ? vSound : null),
    h('span', { class: 'eyebrow' }, L.Eyebrow),
    h('div', { class: 'lockup' }, h('span', { class: 'yr', 'aria-hidden': 'true' }, L.Year), h('h1', null, L.Title)),
    h('span', { class: 'sub1' }, L.Subtitle),
    h('p', null, L.Intro),
    h('div', { class: 'row' }, sb, skip),
  );
  const signin = h('div', { class: 'signin', id: 'signin' }, h('div', { class: 'landing' }, form));

  /* ---------- game layer ---------- */
  const canvas = h('canvas', { id: 'gcan', 'aria-hidden': 'true' });
  const gtags = h('div', { class: 'gtags off', id: 'gtags' });
  const head = h('div', { class: 'g-head', id: 'ghead' });
  const meters = h('div', { class: 'g-meters', id: 'gmeters' });
  const panel = h('aside', { class: 'g-panel', id: 'gpanel', 'aria-label': L['Tactics label'] });
  const namer = h('div', { class: 'namer', id: 'namer', 'aria-label': L['Namer label'] });
  const toastEl = h('div', { class: 'g-toast', id: 'gtoast', 'aria-live': 'polite' });
  const exit = h('a', { class: 'g-exit', href: skipTo }, L['Exit button']);
  const ui = h(
    'div',
    { class: 'g-ui', id: 'gui' },
    h('div', { class: 'g-top' }, head, meters),
    panel,
    namer,
    toastEl,
    exit,
  );
  const ghost = h('div', { class: 'ghost', id: 'ghost', hidden: true });
  const musicLabel = h('span', { class: 'lbl' }, L['Music on']);
  const mBtn = h(
    'button',
    { class: 'music', id: 'musicBtn', type: 'button', 'aria-pressed': 'true' },
    h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    musicLabel,
  );
  const root = h(
    'div',
    { class: 'intro', id: 'intro', role: 'dialog', 'aria-modal': 'true', 'aria-label': L['Dialog label'] },
    canvas,
    h('div', { class: 'vig' }),
    gtags,
    signin,
    ui,
    ghost,
    mBtn,
  );
  const bgm = h('audio', { id: 'bgm', src: musicSrc, loop: true, preload: 'auto' });
  block.replaceChildren(root, bgm);
  document.documentElement.classList.add('locked');
  setIntroOpen(true);

  const listeners = new AbortController();
  const { signal } = listeners;
  const setToast = (...nodes) => {
    toastEl.replaceChildren(...nodes);
    toastEl.normalize();
  };

  /* ---------- game state ---------- */
  const G = {
    phase: 'signin',
    round: 0,
    lv: [[], [], []],
    placed: {},
    count: [0, 0, 0],
    rings: [],
    sel: null,
    drag: null,
    hot: -1,
    suppressUntil: 0,
    stats: { watch: 0, inside: 0, bags: 0 },
    user: '',
    gl: false,
    left: false,
    names: [],
  };
  const GAME = {
    run: false, hits: null, ray: null, ndc: null, dist: 30, onPlace: null, stop: null,
  };
  let D = null;
  let ORDER = [];
  let NB = 0;
  let ROUNDS = [];
  let camera;
  let renderer;
  let idleT = null;
  const acct = (id) => D.accounts.find((x) => x.id === id);
  const tac = (id) => {
    let r = null;
    ROUNDS.forEach((R) => R.tactics.forEach((t) => { if (t.id === id) r = t; }));
    return r;
  };
  const impact = (s) => D.impact[s] || { toast: '', label: '' };

  /* ---------- background music ---------- */
  let musicWanted = load(KEYS.music, true) !== false;
  let fadeT = null;
  if (T) bgm.muted = true;
  function setMusicUI() {
    const playing = musicWanted && !bgm.paused;
    mBtn.classList.toggle('on', playing);
    mBtn.setAttribute('aria-pressed', String(musicWanted));
    musicLabel.textContent = musicWanted ? L['Music on'] : L['Music off'];
    mBtn.setAttribute('aria-label', musicWanted ? L['Music on description'] : L['Music off description']);
  }
  function soundUI() {
    const on = !vid.muted;
    vSound.setAttribute('aria-pressed', String(on));
    soundLabel.textContent = on ? L['Sound off'] : L['Sound on'];
    vSound.setAttribute('aria-label', on ? L['Sound off description'] : L['Sound on description']);
  }
  const videoLoud = () => !!(trailer && !vid.paused && !vid.ended && !vid.muted
    && vid.volume > 0 && G.phase === 'signin');
  function rampTo(v, ms, done) {
    clearInterval(fadeT);
    const v0 = bgm.volume;
    const t0 = Date.now();
    fadeT = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      bgm.volume = Math.max(0, Math.min(1, v0 + (v - v0) * k));
      if (k >= 1) {
        clearInterval(fadeT);
        if (done) done();
      }
    }, 40);
  }
  function playMusic() {
    if (!musicWanted || G.left || videoLoud()) return;
    bgm.volume = 0;
    const pr = bgm.play();
    if (pr && pr.then) pr.then(() => rampTo(VOL, 1500)).catch(() => {});
    else rampTo(VOL, 1500);
    setTimeout(setMusicUI, 50);
  }
  function fadeMusic() {
    G.left = true;
    if (bgm.paused) {
      bgm.remove();
      return;
    }
    rampTo(0, 1200, () => {
      bgm.pause();
      bgm.remove();
    });
  }
  function unlockMusic(e) {
    if (e && e.target && e.target.closest && e.target.closest('#musicBtn,.cardvid')) return;
    document.removeEventListener('pointerdown', unlockMusic, true);
    document.removeEventListener('keydown', unlockMusic, true);
    if (bgm.paused) playMusic();
  }
  bgm.volume = 0;
  playMusic();
  document.addEventListener('pointerdown', unlockMusic, { capture: true, signal });
  document.addEventListener('keydown', unlockMusic, { capture: true, signal });
  bgm.addEventListener('play', setMusicUI);
  bgm.addEventListener('pause', setMusicUI);
  mBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    musicWanted = !musicWanted;
    save(KEYS.music, musicWanted);
    if (musicWanted) {
      if (videoLoud()) {
        vid.muted = true;
        soundUI();
      }
      playMusic();
    } else {
      rampTo(0, 400, () => {
        bgm.pause();
        setMusicUI();
      });
    }
    setMusicUI();
  });
  setMusicUI();
  /* only one soundtrack at a time: the trailer pauses the music, which returns when the trailer
     stops or is muted */
  function syncAudio() {
    if (G.left) return;
    if (videoLoud()) {
      if (!bgm.paused) {
        rampTo(0, 350, () => {
          bgm.pause();
          setMusicUI();
        });
      }
    } else if (bgm.paused && musicWanted) playMusic();
  }

  /* ---------- trailer ---------- */
  if (trailer) {
    vSound.addEventListener('click', (e) => {
      e.stopPropagation();
      vid.muted = !vid.muted;
      if (!vid.muted && vid.paused) {
        const q = vid.play();
        if (q && q.catch) q.catch(() => {});
      }
      soundUI();
    });
    vid.addEventListener('click', () => vSound.click());
    ['play', 'playing', 'pause', 'ended', 'volumechange'].forEach((ev) => vid.addEventListener(ev, syncAudio));
    soundUI();
  }
  // The trailer loads after the poster, so it never competes with the LCP image.
  function startTrailer() {
    if (!trailer) return;
    // The video shows the poster it was given, as in the prototype, from the image already loaded.
    if (posterImg) {
      vid.poster = posterImg.currentSrc || posterImg.src;
      // The image underneath has done its job (first paint, LCP); left visible, its corners would
      // show through the video's rounded clip.
      posterPicture.style.visibility = 'hidden';
    }
    if (T) return;
    vid.src = trailer;
    if (REDUCED) {
      vid.controls = true;
      return;
    }
    vid.autoplay = true;
    const vp = vid.play();
    if (vp && vp.catch) vp.catch(() => {});
  }

  /* ---------- three.js street ---------- */
  function bAt(cx, cy) {
    if (!GAME.hits) return -1;
    const r = canvas.getBoundingClientRect();
    GAME.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    GAME.ray.setFromCamera(GAME.ndc, camera);
    const hit = GAME.ray.intersectObjects(GAME.hits, false);
    return hit.length ? hit[0].object.userData.bi : -1;
  }
  function fit() {
    if (!renderer) return;
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const mob = W <= 760;
    let pl = 0;
    let pr = 0;
    let pb = 0;
    let pt = 0;
    if (G.phase === 'game') {
      const rc = panel.getBoundingClientRect();
      if (mob) {
        pb = rc.height + 16;
        pt = 110;
      } else {
        pl = rc.width + 36;
        pt = 130;
      }
    } else if (G.phase === 'name') {
      const rc = namer.getBoundingClientRect();
      if (mob) {
        pb = rc.height + 16;
        pt = 100;
      } else {
        pr = rc.width + 36;
        pt = 110;
      }
    }
    const aw = Math.max(160, W - pl - pr);
    const ah = Math.max(160, H - pb - pt);
    const tn = Math.tan((camera.fov * Math.PI) / 360);
    GAME.dist = Math.max(21, (15.8 * H) / (tn * aw), (7.4 * H) / (tn * ah));
    camera.setViewOffset(W, H, (pr - pl) / 2, (pb - pt) / 2, W, H);
    camera.updateProjectionMatrix();
  }
  const refit = () => requestAnimationFrame(fit);

  function initGame(THREE) {
    const city = createCity(THREE, canvas, { preset: 'game', reduced: REDUCED, rand: random(3) });
    ({ renderer, camera } = city);
    G.gl = true;
    const { scene, sprite, stars } = city;
    GAME.ray = new THREE.Raycaster();
    GAME.ndc = new THREE.Vector2();
    const KIT = StreetKit(THREE, scene, {
      sprite,
      GLOW: city.GLOW,
      reduced: REDUCED,
      people: 170,
      walkers: 38,
      rand: random(0),
      seeded: !!T,
    });
    KIT.ground();
    G.stats = KIT.stats;
    city.addLights();
    city.addBackground();

    /* the six brand buildings, anonymous, same footprint as the portal skyline */
    const MAXV = Math.max(...D.accounts.map((a) => a.total));
    GAME.hits = [];
    const B = ORDER.map((id, i) => {
      const rel = acct(id).total / MAXV;
      const { w, h: ht, x } = footprint(i, rel);
      const Tw = city.tower(w, ht, w, x, 0, i + 1, 0.06, true);
      const edges = city.edges(Tw);
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.4, ht + 2.4, w + 1.6),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(x, (ht + 2.4) / 2, 0.4);
      hit.userData.bi = i;
      scene.add(hit);
      GAME.hits.push(hit);
      const halo = sprite(0xffb55e, w * 3.4, ht * 1.5, 0.04);
      halo.position.set(x, ht * 0.5, -2);
      scene.add(halo);
      const tag = h('div', { class: 'gtag' });
      gtags.append(tag);
      const b = {
        i, id, x, w, h: ht, T: Tw, edges, halo, tag, lit: 0.06, drawn: -1, pulse: 0, power: 0, txt: '',
      };
      KIT.add(b);
      return b;
    });
    GAME.onPlace = (bi, r, s) => {
      const b = B[bi];
      KIT.ring(b, r, false, s);
      KIT.burst(b, r, s);
      b.power += s * s;
      if (s >= 1.5) b.pulse = 1.6;
      else b.pulse = s >= 1 ? 0.6 : 0.18;
    };

    const cam = { x: 0, y: 7, z: 40 };
    const v3 = new THREE.Vector3();
    let uiT = 0;
    let simT = 0;
    GAME.dist = 30;
    function tagContent(b) {
      const nb = h('span', { class: 'nb' }, String(b.i + 1));
      if (G.phase === 'name') {
        const nm = String(G.names[b.i] || '').trim();
        return { key: `n:${nm}`, nodes: [nb, nm || acct(b.id).name] };
      }
      const [label, n] = [
        [L['Tag watching'], b.watchN],
        [L['Tag inside'], b.inside],
        [L['Tag bags'], b.bags],
      ][Math.min(G.round, 2)];
      return {
        key: `${G.round}:${n}`,
        nodes: [nb, ...fill(label, { n: h('b', { class: 'num' }, String(n)) })],
      };
    }
    function step(dt, noRender, time) {
      let t = time;
      if (T) {
        simT += dt;
        t = simT;
      }
      const W = root.clientWidth;
      const H = root.clientHeight;
      const sign = G.phase === 'signin';
      let tx = REDUCED || T ? 0 : Math.sin(t * 0.12) * 0.8;
      let tz = GAME.dist;
      if (sign) {
        tx = T ? 0 : Math.sin(t * 0.09) * 8;
        tz = Math.max(GAME.dist, 30) + (T ? 0 : Math.cos(t * 0.07) * 3);
      }
      cam.x = damp(cam.x, tx, 1.4, dt);
      cam.z = damp(cam.z, tz, 1.8, dt);
      cam.y = damp(cam.y, 3.2 + cam.z * 0.14, 1.8, dt);
      camera.position.set(cam.x, cam.y, cam.z);
      camera.lookAt(0, 3.6, 0);
      KIT.update(dt, t, G.lv, G.hot, ROUND_COLORS[G.round]);
      B.forEach((b) => {
        const tot = G.lv[0][b.i] + G.lv[1][b.i] + G.lv[2][b.i];
        const pw = b.power;
        const lit = 0.06 + pw * 0.11;
        const target = G.phase === 'name' ? Math.max(0.92, lit) : Math.min(1, lit);
        b.lit = damp(b.lit, target, target > b.lit ? 3.6 : 2.5, dt);
        if (Math.abs(b.lit - b.drawn) > 0.015) {
          b.T.fac.draw(b.lit);
          b.drawn = b.lit;
        }
        if (b.pulse > 0) b.pulse -= dt * 1.1;
        const pu = Math.max(0, b.pulse);
        const hot = G.hot === b.i;
        b.T.side.emissiveIntensity = 0.85 + Math.min(0.75, pw * 0.07) + pu * 1.5 + (hot ? 0.45 : 0);
        const eo = b.edges.material;
        eo.opacity = damp(eo.opacity, hot ? 1 : 0.28 + 0.07 * tot, 8, dt);
        eo.color.setHex(hot ? ROUND_COLORS[G.round] : 0x4b8fe0);
        b.halo.material.opacity = Math.min(0.9, 0.03 + 0.32 * b.lit + pu * 0.4);
        b.halo.scale.set(b.w * (3.4 + pu * 1.6), b.h * (1.5 + pu * 0.5), 1);
      });
      /* labels */
      uiT -= dt;
      const refresh = uiT <= 0;
      if (refresh) uiT = 0.2;
      B.forEach((b) => {
        v3.set(b.x, b.h + 1.0, 0).project(camera);
        const px = ((v3.x * 0.5 + 0.5) * W).toFixed(1);
        const py = ((-v3.y * 0.5 + 0.5) * H).toFixed(1);
        b.tag.style.transform = `translate(${px}px,${py}px) translate(-50%,-100%)`;
        if (refresh) {
          const c = tagContent(b);
          if (c.key !== b.txt) {
            b.tag.replaceChildren(...c.nodes);
            b.tag.normalize();
            b.txt = c.key;
          }
          b.tag.classList.toggle('hot', G.hot === b.i);
        }
      });
      // eslint-disable-next-line no-use-before-define
      if (refresh && G.phase !== 'signin') renderMeters();
      if (!REDUCED) stars.rotation.y += dt * 0.004;
      if (!noRender) renderer.render(scene, camera);
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(root);
    else window.addEventListener('resize', fit, { signal });
    fit();
    GAME.run = true;
    addScene(step, () => GAME.run);
    const loop = startLoop(THREE, step, { test: !!T });
    GAME.stop = () => {
      GAME.run = false;
      loop.stop();
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch { /* ignore */ }
    };
  }

  /* ---------- round panel ---------- */
  function armIdle() {
    clearTimeout(idleT);
    panel.classList.remove('idle');
    if (G.phase !== 'game' || G.count[G.round] > 0) return;
    idleT = setTimeout(() => {
      if (G.phase === 'game' && G.count[G.round] === 0 && !G.drag) {
        panel.classList.add('idle');
        setToast(L['Idle toast']);
      }
    }, IDLE);
  }
  function renderMeters() {
    const s = G.stats;
    const r = G.phase === 'name' ? 3 : G.round;
    const gm = (cls, dim, label, n) => h(
      'div',
      { class: `gm ${cls}${dim ? ' dim' : ''}` },
      h('span', null, label),
      h('b', { class: 'num' }, String(n)),
    );
    meters.replaceChildren(
      gm('r1', r < 0, L.Watching, s.watch),
      gm('r2', r < 1, L.Inside, s.inside),
      gm('r3', r < 2, L.Bags, s.bags),
    );
  }
  function updateProg() {
    const r = G.round;
    const c = G.count[r];
    const p = panel.querySelector('#gprog');
    const n = panel.querySelector('#gnext');
    if (!p) return;
    const bar = h('span');
    bar.style.width = `${Math.min(100, (c / NEED) * 100)}%`;
    const progress = c < NEED
      ? fill(L['Progress need'], { progress: h('b', null, text(L['Progress count'], { count: fmt(c), need: NEED })) })
      : fill(L['Progress done'], { progress: h('b', null, text(L['Progress done count'], { count: fmt(c) })) });
    p.replaceChildren(...progress, h('div', { class: 'bar2' }, bar));
    p.normalize();
    n.disabled = c < NEED;
    n.textContent = r < ROUNDS.length - 1
      ? text(L['Next round'], { round: ROUNDS[r + 1].title })
      : L['Name button'];
    ROUNDS[r].tactics.forEach((t) => {
      let u = 0;
      for (let i = 0; i < NB; i += 1) if (G.placed[`${r}:${t.id}:${i}`]) u += 1;
      const el = panel.querySelector(`[data-u="${t.id}"]`);
      if (el) {
        el.textContent = u ? text(L.Uses, { impact: impact(t.strength).label, n: u, total: NB }) : '';
        el.className = `uses s${String(t.strength).replace('.', '')}`;
      }
    });
  }
  function renderRound() {
    const r = G.round;
    const R = ROUNDS[r];
    root.style.setProperty('--rc', RC[r]);
    head.replaceChildren(h('span', { class: 'eyebrow' }, R.eyebrow), h('h2', null, R.title), h('p', null, R.description));
    const steps = [0, 1, 2].map((i) => {
      let cls = '';
      if (i < r) cls = 'done';
      else if (i === r) cls = 'now';
      return h('i', { class: cls });
    });
    const tactic = (t, i) => h(
      'button',
      {
        class: 'tac',
        type: 'button',
        'data-t': t.id,
        'aria-pressed': String(G.sel === t.id),
        'data-hint': i === 0 ? L['Drag hint'] : null,
      },
      h('span', { class: 'ico' }, icon(t.icon)),
      h('span', null, h('b', null, t.name), h('small', null, t.description), h('span', { class: 'uses', 'data-u': t.id })),
    );
    panel.replaceChildren(
      h('div', { class: 'steps3', 'aria-hidden': 'true' }, steps),
      h('span', { class: 'eyebrow' }, text(L['Tactics heading'], { round: R.title.toLowerCase() })),
      h('div', { class: 'tlist' }, R.tactics.map(tactic)),
      h('div', { class: 'hint' }, L.Hint),
      h('div', { class: 'prog', id: 'gprog' }),
      h('button', { class: 'btn-p', id: 'gnext', type: 'button', disabled: true }),
    );
    updateProg();
    renderMeters();
    armIdle();
  }

  function place(tid, bi) {
    const r = G.round;
    const key = `${r}:${tid}:${bi}`;
    if (!ROUNDS[r].tactics.some((t) => t.id === tid)) return;
    if (G.placed[key]) {
      setToast(L['Again toast']);
      return;
    }
    const Tc = tac(tid);
    const s = Tc.strength;
    G.placed[key] = 1;
    G.lv[r][bi] += s;
    G.count[r] += s;
    G.rings.push([bi, r, s]);
    if (GAME.onPlace) GAME.onPlace(bi, r, s);
    updateProg();
    armIdle();
    let msg = L['Small message'];
    if (s >= 1.5) msg = text(L['Strong message'], { done: ROUNDS[r].done });
    else if (s >= 1) msg = ROUNDS[r].done;
    setToast(...fill(L['Placed toast'], { impact: h('b', null, `${impact(s).toast}.`), tactic: Tc.name, message: msg }));
  }

  /* ---------- enter the portal ---------- */
  function enterTo(names, lv, rings) {
    fadeMusic();
    enterPortal({
      user: G.user,
      names: (names || []).map((x) => String(x || '').trim()),
      lv: lv || G.lv,
      rings: rings || G.rings,
    }, NB || 6);
    root.classList.add('bye');
    document.documentElement.classList.remove('locked');
    try { window.scrollTo(0, 0); } catch { /* ignore */ }
    setTimeout(() => {
      listeners.abort();
      clearTimeout(idleT);
      if (GAME.stop) GAME.stop();
      root.remove();
    }, 650);
  }

  /* ---------- naming ---------- */
  const saved = loadIntro();
  let ready = null; // resolves once the data and, if possible, the game are set up
  const enter = (...args) => ready.then(() => enterTo(...args));

  function startNaming() {
    clearTimeout(idleT);
    panel.classList.remove('idle');
    G.phase = 'name';
    G.sel = null;
    G.hot = -1;
    ui.classList.add('on', 'naming');
    root.classList.add('naming');
    panel.hidden = true;
    gtags.classList.remove('off');
    root.style.setProperty('--rc', '#ffd36e');
    head.replaceChildren(h('span', { class: 'eyebrow' }, L['Naming eyebrow']), h('h2', null, L['Naming title']), h('p', null, L['Naming text']));
    const s = G.stats;
    const prev = (saved && saved.names) || [];
    const inputs = ORDER.map((id, i) => h('input', { class: 'inp', 'data-n': i, maxlength: '40', placeholder: acct(id).name, value: prev[i] || '' }));
    const useSample = h('button', { class: 'btn-g', type: 'button', id: 'useSample' }, L['Sample button']);
    const nameForm = h(
      'form',
      { id: 'nameForm' },
      h('div', { class: 'nlist' }, inputs.map((inp, i) => h(
        'label',
        { class: 'nrow' },
        h('span', { class: 'nb' }, String(i + 1)),
        h('span', { class: 'sr' }, text(L['Building label'], { n: i + 1 })),
        inp,
      ))),
      h('div', { class: 'row' }, h('button', { class: 'btn-p', type: 'submit' }, L['Enter button']), useSample),
    );
    const summary = G.gl ? h('div', { class: 'sum' }, text(L.Summary, {
      points: fmt(G.count[0] + G.count[1] + G.count[2]),
      watch: s.watch,
      inside: s.inside,
      bags: s.bags,
    })) : null;
    // replaceChildren would turn a null into the text "null", so leave the summary out instead.
    namer.replaceChildren(...[
      h('span', { class: 'eyebrow' }, L['Namer eyebrow']),
      h('h2', null, L['Namer title']),
      summary,
      h('p', null, L['Namer text']),
      nameForm,
    ].filter(Boolean));
    namer.classList.add('on');
    G.names = ORDER.map((_, i) => prev[i] || '');
    namer.addEventListener('input', (e) => {
      const i = e.target.dataset.n;
      if (i !== undefined) G.names[Number(i)] = e.target.value;
    });
    nameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      enter(G.names);
    });
    useSample.addEventListener('click', () => enter([]));
    setToast(L['Naming toast']);
    renderMeters();
    setTimeout(() => {
      const f = namer.querySelector('input');
      if (f) try { f.focus({ preventScroll: true }); } catch { /* ignore */ }
    }, 300);
    refit();
  }

  function startGame() {
    if (trailer) try { vid.pause(); } catch { /* ignore */ }
    signin.classList.add('out');
    if (!NB) {
      enterTo([]);
      return;
    }
    if (!G.gl || !ROUNDS.length) {
      startNaming();
      return;
    }
    G.phase = 'game';
    ui.classList.add('on');
    gtags.classList.remove('off');
    renderRound();
    setToast(text(L['Welcome toast'], { user: G.user || 'there' }));
    refit();
  }

  /* ---------- sign-in ---------- */
  // Both buttons need a portal session: signed-out visitors go through login first and come
  // back with ?bta=start, which resumes the game. Skip goes to the dashboard (block row
  // `skip-link`, default /adobe/portal), through login when signed out. Where there is no
  // auth worker (aem.page, localhost) the buttons just work.
  const session = getSession();
  const userName = session.then((ses) => ses.name || (saved && saved.user) || '');
  const actions = {
    start: () => ready.then(startGame),
    skip: () => { window.location.href = skipTo; },
  };
  const run = async (action) => {
    const ses = await session;
    if (ses.state === 'signed-out') {
      loginAndReturn(action === 'skip' ? skipTo : action);
      return;
    }
    G.user = await userName;
    actions[action]();
  };
  skip.addEventListener('click', () => run('skip'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run('start');
  });
  const resume = new URLSearchParams(window.location.search).get('bta');
  if (actions[resume]) {
    const url = new URL(window.location.href);
    url.searchParams.delete('bta');
    window.history.replaceState(null, '', url);
    session.then((ses) => { if (ses.state !== 'signed-out') run(resume); });
  }

  /* ---------- round panel input ---------- */
  panel.addEventListener('click', (e) => {
    const n = e.target.closest('#gnext');
    if (n && !n.disabled) {
      if (G.round < ROUNDS.length - 1) {
        G.round += 1;
        G.sel = null;
        renderRound();
        setToast(text(L['Round toast'], { round: ROUNDS[G.round].title }));
      } else startNaming();
      return;
    }
    const t = e.target.closest('.tac');
    if (!t || Date.now() < G.suppressUntil) return;
    G.sel = G.sel === t.dataset.t ? null : t.dataset.t;
    panel.querySelectorAll('.tac').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === G.sel)));
    if (G.sel) setToast(...fill(L['Selected toast'], { tactic: h('b', null, tac(G.sel).name) }));
  });

  /* ---------- drag and drop ---------- */
  panel.addEventListener('pointerdown', (e) => {
    armIdle();
    const t = e.target.closest('.tac');
    if (!t || e.button > 0) return;
    G.drag = { id: t.dataset.t, x0: e.clientX, y0: e.clientY, on: false };
    try { t.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  window.addEventListener('pointermove', (e) => {
    const d = G.drag;
    if (d) {
      if (!d.on && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) {
        d.on = true;
        const tt = tac(d.id);
        ghost.replaceChildren(h('span', { class: 'ico' }, icon(tt.icon)), tt.name);
        ghost.hidden = false;
      }
      if (d.on) {
        e.preventDefault();
        ghost.style.transform = `translate(${e.clientX + 12}px,${e.clientY - 18}px)`;
        G.hot = bAt(e.clientX, e.clientY);
      }
      return;
    }
    if (G.phase === 'game' && G.sel && e.target === canvas) {
      G.hot = bAt(e.clientX, e.clientY);
      canvas.style.cursor = G.hot >= 0 ? 'copy' : 'default';
    } else G.hot = -1;
  }, { passive: false, signal });
  function endDrag(e, cancel) {
    const d = G.drag;
    if (!d) return;
    G.drag = null;
    if (d.on) {
      G.suppressUntil = Date.now() + 350;
      ghost.hidden = true;
      if (!cancel) {
        const bi = bAt(e.clientX, e.clientY);
        if (bi >= 0) place(d.id, bi);
        else setToast(L['Drop toast']);
      }
      G.hot = -1;
    }
  }
  window.addEventListener('pointerup', (e) => endDrag(e, false), { signal });
  window.addEventListener('pointercancel', (e) => endDrag(e, true), { signal });
  canvas.addEventListener('pointerdown', () => armIdle());
  canvas.addEventListener('click', (e) => {
    if (G.phase !== 'game') return;
    const bi = bAt(e.clientX, e.clientY);
    if (bi < 0) return;
    if (G.sel) place(G.sel, bi);
    else setToast(L['Pick first toast']);
  });
  document.addEventListener('keydown', (e) => {
    if (G.phase !== 'game' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && G.sel) {
      G.sel = null;
      renderRound();
      return;
    }
    const n = parseInt(e.key, 10);
    if (G.sel && n >= 1 && n <= NB) place(G.sel, n - 1);
  }, { signal });

  /* ---------- lazy start: after the poster has loaded ---------- */
  const posterLoaded = !posterImg || posterImg.complete
    ? Promise.resolve()
    : new Promise((r) => {
      posterImg.addEventListener('load', r, { once: true });
      posterImg.addEventListener('error', r, { once: true });
    });
  // Edge Delivery shows this section only once its first image (the poster) has loaded, so the
  // Start button can take focus 400 ms after that, as in the prototype, unless the user has
  // already moved focus.
  posterLoaded.then(() => setTimeout(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    try { sb.focus({ preventScroll: true }); } catch { /* ignore */ }
  }, 400));
  // In test mode the startup step is recorded, so a stalled start can be diagnosed.
  const stage = (name) => { if (T) window.BTA_TEST.introStage = name; };
  stage('poster');
  ready = posterLoaded.then(async () => {
    stage('data');
    startTrailer();
    D = await loadData(config.data || '/enablement/data/bta.json');
    stage('three');
    ORDER = D.skyline;
    NB = ORDER.length;
    ROUNDS = D.rounds;
    G.lv = [0, 1, 2].map(() => ORDER.map(() => 0));
    G.names = ORDER.map(() => '');
    if (NB && ROUNDS.length) {
      try {
        if (!hasWebGL()) throw new Error('WebGL unavailable');
        initGame(await loadThree());
      } catch (err) {
        G.gl = false;
        // eslint-disable-next-line no-console
        console.warn(err);
      }
    }
    if (T) window.BTA_TEST.introReady = true;
  });
}

export default function decorate(block) {
  try {
    decorateIntro(block);
  } finally {
    markLoaded(block);
  }
}
