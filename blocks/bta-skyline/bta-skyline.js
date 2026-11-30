/*
 * BTA Skyline: the portal hero. A 3D dusk street with one tower per skyline account, lit by its
 * opportunity; the rings earned in the intro; a vehicle that upgrades bus, van, SUV, sports car,
 * supercar as commitments move the selected deal; clickable buildings and labels; two easter eggs
 * (the vehicle and the moon); visit, objection, commitment and egg stats.
 * Ported from prototype/sko-portal.html (buildHero, initCity and the hero helpers). Keep the order
 * of object creation and random calls: the seeded test mode compares it pixel for pixel.
 *
 * Block table (key | value, any order, keys ignore case): Eyebrow, Caption, Data, plus optional
 * label rows that override the interface copy (see LABELS).
 *
 * The WebGL renderer is created only once the portal is ready (after bta:enter, or at once when
 * no intro is open). Talks to the other blocks only through events: listens for bta:select,
 * bta:commit and bta:pulse; emits bta:select and bta:egg.
 */
import { readBlockConfig } from '../../scripts/bta/config.js';
import loadData from '../../scripts/bta/data.js';
import renameAccounts from '../../scripts/bta/rename.js';
import loadThree, { hasWebGL } from '../../scripts/bta/three.js';
import { createCity, damp, footprint, startLoop } from '../../scripts/bta/city.js';
import StreetKit from '../../scripts/bta/street-kit.js';
import { addScene, random, testMode } from '../../scripts/bta/test-mode.js';
import {
  EVENTS, KEYS, emit, load, on, whenPortalReady,
} from '../../scripts/bta/state.js';
import {
  addEgg, fill, h, labels, loadCommits, money, recordVisit, stageOf, tierOf, weighted,
} from '../../scripts/bta/portal.js';

const LABELS = {
  Eyebrow: 'Your accounts at dusk',
  Caption: 'of opportunity waiting to be lit',
  'Forecast text': "Forecast {forecast} at today's confidence. Commit in Tell the story to raise it.",
  'Intro toast': 'Pick a building. The brighter it burns, the bigger the opportunity. Your ride parks outside the account you last worked on.',
  'Story button': 'Tell the story',
  'Plan button': 'See the plan',
  'Van toast': 'You found the Adobe van. A bonus objection just rolled into the objection deck below.',
  'Moon toast': 'Every account lit: {total} of opportunity.',
  'Upgrade toast': '{name} is now {stage}, {weighted} weighted. Your ride is now a {vehicle}.',
  'Supercar toast': 'That is the supercar. Go and close it.',
  'Downgrade toast': '{name} dropped back to {stage}. Your ride is back to a {vehicle}.',
  'Next tip': 'Next up: a {vehicle}. Make the next commitment to upgrade.',
  'Pole tip': 'Supercar. You are in pole position. Go and close it.',
  'Streak one': 'Visit streak {count} day',
  'Streak many': 'Visit streak {count} days',
  'Seen stat': 'Objections seen {count}',
  'Commit stat': 'Commitments {count}',
  'Egg stat': 'Easter eggs {count}',
  'Count of': '{n} of {total}',
  'Tag label': '{name}, {value} opportunity',
};

const EGG_COUNT = 2;

/**
 * Resolves once the element has a size. A block's CSS and JS load in parallel, so the hero can
 * exist before its stylesheet gives it a height; the camera must not start from that.
 */
function sized(el) {
  if (el.clientWidth && el.clientHeight) return Promise.resolve();
  return new Promise((resolve) => {
    const ro = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) {
        ro.disconnect();
        resolve();
      }
    });
    ro.observe(el);
  });
}

async function init(block, config) {
  const L = labels(config, LABELS);
  const T = testMode();
  const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [intro, raw] = await Promise.all([whenPortalReady(), loadData(config.data || '/enablement/data/bta.json')]);
  const data = renameAccounts(raw, intro && intro.names);
  const { accounts, stages, skyline: ORDER, objections, tips } = data;
  if (!accounts.length || !ORDER.length) return;

  const acct = (id) => accounts.find((x) => x.id === id);
  const TOTAL = accounts.reduce((s, a) => s + a.total, 0);
  const MAXV = Math.max(...ORDER.map((id) => acct(id).total));
  const streak = recordVisit();
  const state = { acct: accounts[0].id, pane: 'plan', tip: 0 };
  const HERO = { b: {}, allOn: 0, hover: null, vanHover: false, focus: null };
  const tier = (id) => tierOf(loadCommits(), id);
  const vehicleName = (t) => stageOf(stages, t).vehicle.toLowerCase();

  /* static DOM */
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const bigTotal = h('span', { class: 'num big-total' }, money(TOTAL));
  const forecast = h('span', { class: 'h-sub2' });
  const stats = h('div', { class: 'h-stats' });
  const tipEl = h('div', { class: 'tipb', hidden: true });
  const toast = h('div', { class: 'h-bottom', 'aria-live': 'polite' });
  const tagsEl = h('div', { class: 'tags' }, ORDER.map((id) => {
    const a = acct(id);
    return h(
      'button',
      {
        class: 'tag',
        'data-bld': id,
        'aria-pressed': 'false',
        'aria-label': fill(L['Tag label'], { name: a.name, value: money(a.total) }).join(''),
      },
      h('span', { class: 'name' }, a.name),
      h('span', { class: 'val num' }, money(a.total)),
    );
  }));
  const wrap = h(
    'div',
    { class: 'hero3d' },
    canvas,
    h('div', { class: 'scrim' }),
    h(
      'div',
      { class: 'h-top' },
      h('span', { class: 'eyebrow' }, L.Eyebrow),
      h('div', { class: 'h-big' }, bigTotal, h('span', { class: 'h-sub' }, L.Caption), forecast),
    ),
    stats,
    tagsEl,
    tipEl,
    toast,
  );
  block.replaceChildren(wrap);

  const setToast = (...nodes) => {
    toast.replaceChildren(...nodes);
    toast.normalize(); // one text node per run, as in the prototype's markup
  };
  const of = (n, total) => fill(L['Count of'], { n, total }).join('');
  function renderStats() {
    const seen = load(KEYS.seen, []).length;
    const eggs = load(KEYS.eggs, []).length;
    const commits = loadCommits();
    const commitCount = accounts.reduce((t, a) => t + tierOf(commits, a.id), 0);
    const stat = (label, count) => h('span', null, fill(label, { count: h('b', { class: 'num' }, count) }));
    stats.replaceChildren(
      stat(streak === 1 ? L['Streak one'] : L['Streak many'], String(streak)),
      stat(L['Seen stat'], of(seen, objections.length)),
      stat(L['Commit stat'], of(commitCount, accounts.length * 4)),
      stat(L['Egg stat'], of(eggs, EGG_COUNT)),
    );
  }
  function updateWeighted() {
    const commits = loadCommits();
    const all = accounts.reduce((t, a) => t + weighted(a, stages, tierOf(commits, a.id)), 0);
    forecast.textContent = fill(L['Forecast text'], { forecast: money(all) }).join('');
  }
  const parkTip = (id) => {
    const t = tier(id);
    return t < 4 ? fill(L['Next tip'], { vehicle: vehicleName(t + 1) }).join('') : L['Pole tip'];
  };
  function selectedToast(id) {
    const a = acct(id);
    setToast(
      h('b', null, a.name),
      ' ',
      h('span', { class: 'num' }, money(a.total)),
      h('button', { class: 'go', 'data-jump': 'story' }, L['Story button']),
      h('button', { 'data-jump': 'plan' }, L['Plan button']),
    );
  }
  const refreshSkyline = () => tagsEl.querySelectorAll('.tag').forEach((t) => {
    t.setAttribute('aria-pressed', String(t.dataset.bld === state.acct));
  });
  const pulse = (id) => { if (HERO.b[id]) HERO.b[id].pulse = 2.6; };

  // As in the prototype, no label is highlighted until an account is picked.
  setToast(L['Intro toast']);
  renderStats();
  updateWeighted();
  if (!REDUCED && !T) {
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 1400);
      bigTotal.textContent = money(TOTAL * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(tick);
    };
    tick(t0);
  }

  /* interactions shared with the other blocks */
  function pick(id) {
    state.acct = id;
    refreshSkyline();
    selectedToast(id);
    if (HERO.focus) HERO.focus(id, 0);
    emit(EVENTS.select, { accountId: id, source: 'skyline' });
  }
  function vanEgg() {
    addEgg('van');
    renderStats();
    emit(EVENTS.egg, { id: 'van' });
    setToast(L['Van toast']);
  }
  function moonEgg() {
    addEgg('sun');
    renderStats();
    emit(EVENTS.egg, { id: 'sun' });
    HERO.allOn = 4.5;
    setToast(...fill(L['Moon toast'], { total: h('b', { class: 'num' }, money(TOTAL)) }));
  }

  wrap.addEventListener('click', (e) => {
    const t = e.target.closest('[data-bld],[data-jump]');
    if (!t) return;
    if (t.dataset.bld) pick(t.dataset.bld);
    else {
      state.pane = t.dataset.jump;
      refreshSkyline();
      emit(EVENTS.select, { accountId: state.acct, pane: state.pane, scroll: true, source: 'skyline' });
    }
  });

  on(EVENTS.select, (d) => {
    if (!d || d.source === 'skyline') return;
    if (d.accountId && acct(d.accountId)) state.acct = d.accountId;
    if (d.pane === 'plan' || d.pane === 'story') state.pane = d.pane;
    refreshSkyline();
    if (d.kind !== 'pane' && d.accountId) selectedToast(state.acct);
    if (HERO.focus) HERO.focus(state.acct, 0);
  });
  on(EVENTS.commit, (d) => {
    if (!d) return;
    updateWeighted();
    renderStats();
    const { accountId: id, tier: now, previousTier: was } = d;
    if (now === was || !acct(id)) return;
    const a = acct(id);
    if (HERO.focus) HERO.focus(id, now > was ? 1 : -1);
    const st = stageOf(stages, now);
    if (now > was) {
      const msg = fill(L['Upgrade toast'], {
        name: h('b', null, a.name),
        stage: h('b', null, st.name),
        weighted: h('span', { class: 'num' }, money(weighted(a, stages, now))),
        vehicle: vehicleName(now),
      });
      setToast(...msg, now === 4 ? ` ${L['Supercar toast']}` : '');
      if (now === 4) pulse(id);
    } else {
      setToast(...fill(L['Downgrade toast'], { name: h('b', null, a.name), stage: h('b', null, st.name), vehicle: vehicleName(now) }));
    }
  });
  on(EVENTS.pulse, (d) => {
    if (d && d.accountId) pulse(d.accountId);
    renderStats();
  });

  /* 3D city */
  let THREE;
  try {
    if (!hasWebGL()) throw new Error('WebGL unavailable');
    THREE = await loadThree();
  } catch (err) {
    wrap.classList.add('nogl');
    // eslint-disable-next-line no-console
    console.warn(err);
    return;
  }

  await sized(wrap);
  const rnd = random(1);
  const city = createCity(THREE, canvas, { preset: 'hero', reduced: REDUCED, rand: rnd });
  const {
    renderer, scene, camera, sprite, GLOW, stars, moon,
  } = city;
  const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({
    map: GLOW,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const KIT = StreetKit(THREE, scene, {
    sprite, GLOW, reduced: REDUCED, people: 130, walkers: 32, rand: random(2), seeded: !!T,
  });
  KIT.ground();
  const HLV = intro && intro.lv ? intro.lv : null;
  city.addLights();
  const { spot } = city;
  city.addBackground();

  /* account towers */
  ORDER.forEach((id, i) => {
    const a = acct(id);
    const rel = a.total / MAXV;
    const { w, h: ht, x } = footprint(i, rel);
    const Tw = city.tower(w, ht, w, x, 0, i + 1, 0.2, true);
    const edges = city.edges(Tw);
    const halo = sprite(0xffb55e, w * 3.4, ht * 1.5, 0.1);
    halo.position.set(x, ht * 0.5, -2);
    scene.add(halo);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, w * 2.2), glowMat(0xffc766, 0.1));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.03, w * 0.6);
    scene.add(pool);
    const beamGeo = new THREE.CylinderGeometry(0.2, w * 0.55, 16, 24, 1, true);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
      color: 0xffd36e,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }));
    beam.position.set(x, ht + 8.4, 0);
    scene.add(beam);
    const beacon = sprite(0xff3b2f, 1.1, 1.1, 0.9);
    beacon.position.set(x, ht + 0.9, 0);
    scene.add(beacon);
    Tw.mesh.userData.id = id;
    HERO.b[id] = {
      id,
      T: Tw,
      x,
      h: ht,
      w,
      base: 0.2 + 0.5 * rel,
      cur: 0.2,
      drawn: -1,
      edges,
      halo,
      pool,
      beam,
      beacon,
      pulse: 0,
      rel,
      tag: tagsEl.querySelector(`.tag[data-bld="${id}"]`),
      phase: i * 1.7,
    };
    KIT.add(HERO.b[id]);
  });

  /* carry the rings earned in the game onto the skyline */
  const HR = intro && intro.rings;
  if (HR && HR.length) {
    HR.forEach(([bi, r, s]) => {
      const b = HERO.b[ORDER[bi]];
      if (b) KIT.ring(b, r, true, s);
    });
  } else if (HLV) {
    ORDER.forEach((id, i) => {
      for (let r = 0; r < 3; r += 1) {
        const n = Math.round((HLV[r] && HLV[r][i]) || 0);
        for (let j = 0; j < n; j += 1) KIT.ring(HERO.b[id], r, true, 1);
      }
    });
  }

  /* account vehicles: bus, van, SUV, sports car, supercar */
  const mt = (c, r, mm, em) => new THREE.MeshStandardMaterial({
    color: c,
    roughness: r == null ? 0.4 : r,
    metalness: mm == null ? 0.4 : mm,
    emissive: em || 0,
  });
  const GLASS = mt(0x9fc6ff, 0.1, 0.6, 0x16304d);
  const TIRE = mt(0x090b11, 0.7, 0);
  const HL = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
  const TL = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  function BX(g, w, ht, d, ma, x, y, z) {
    const q = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), ma);
    q.position.set(x, y, z);
    g.add(q);
    return q;
  }
  function wheels(g, xs, r, z) {
    xs.forEach((x) => {
      [-1, 1].forEach((sg) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.26, 18), TIRE);
        c.rotation.x = Math.PI / 2;
        c.position.set(x, r, sg * z);
        g.add(c);
      });
    });
  }
  function lights(g, fx, y, z) {
    BX(g, 0.08, 0.16, 0.28, HL, fx, y, z);
    BX(g, 0.08, 0.16, 0.28, HL, fx, y, -z);
    BX(g, 0.08, 0.14, 0.9, TL, -fx, y, 0);
  }
  function beamPlane(g, x, op) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2), glowMat(0xfff2c4, op));
    c.rotation.x = -Math.PI / 2;
    c.position.set(x, 0.04, 0);
    g.add(c);
  }
  function mkCar(t) {
    const g = new THREE.Group();
    let b;
    if (t === 0) {
      b = mt(0xeef1f7, 0.5, 0.2);
      BX(g, 3.5, 1.25, 1.25, b, 0, 0.95, 0);
      BX(g, 3.52, 0.22, 1.27, mt(0x1473e6, 0.4, 0.3), 0, 0.55, 0);
      BX(g, 3.1, 0.42, 1.28, GLASS, -0.1, 1.2, 0);
      BX(g, 0.05, 0.5, 0.9, GLASS, 1.76, 1.05, 0);
      wheels(g, [-1.1, 1.05], 0.33, 0.6);
      lights(g, 1.76, 0.5, 0.4);
      beamPlane(g, 3.6, 0.25);
    } else if (t === 1) {
      b = mt(0xe9edf5, 0.45, 0.25);
      BX(g, 3.1, 0.8, 1.3, b, 0, 0.75, 0);
      BX(g, 1.8, 0.95, 1.3, b, -0.6, 1.4, 0);
      BX(g, 1.1, 0.7, 1.2, GLASS, 0.95, 1.3, 0);
      BX(g, 3.12, 0.14, 1.32, mt(0xeb1000, 0.4, 0.3), 0, 0.62, 0);
      wheels(g, [-0.95, 0.95], 0.34, 0.62);
      lights(g, 1.56, 0.8, 0.4);
      beamPlane(g, 3.5, 0.3);
    } else if (t === 2) {
      b = mt(0x1c2c52, 0.3, 0.6);
      BX(g, 3.0, 0.75, 1.35, b, 0, 0.78, 0);
      BX(g, 1.9, 0.62, 1.2, GLASS, -0.15, 1.38, 0);
      BX(g, 0.08, 0.1, 1.1, b, 1.45, 0.95, 0);
      wheels(g, [-0.95, 0.95], 0.4, 0.65);
      lights(g, 1.5, 0.85, 0.45);
      beamPlane(g, 3.5, 0.35);
    } else if (t === 3) {
      b = mt(0xc3ccdb, 0.2, 0.8);
      BX(g, 3.1, 0.42, 1.4, b, 0, 0.48, 0);
      BX(g, 1.0, 0.22, 1.3, b, 1.15, 0.35, 0);
      BX(g, 1.2, 0.33, 1.05, GLASS, -0.25, 0.82, 0);
      BX(g, 0.1, 0.18, 1.25, b, -1.45, 0.85, 0);
      wheels(g, [-0.95, 0.95], 0.33, 0.68);
      lights(g, 1.55, 0.5, 0.5);
      beamPlane(g, 3.6, 0.4);
    } else {
      b = mt(0xd40000, 0.2, 0.7, 0x3a0000);
      BX(g, 3.3, 0.38, 1.45, b, 0, 0.46, 0);
      BX(g, 1.1, 0.2, 1.35, b, 1.35, 0.3, 0);
      BX(g, 1.05, 0.3, 0.95, GLASS, -0.2, 0.78, 0);
      BX(g, 0.14, 0.1, 1.35, b, -1.6, 0.98, 0);
      BX(g, 0.08, 0.2, 0.1, b, -1.6, 0.85, 0.5);
      BX(g, 0.08, 0.2, 0.1, b, -1.6, 0.85, -0.5);
      wheels(g, [-1, 1], 0.34, 0.72);
      lights(g, 1.65, 0.45, 0.5);
      beamPlane(g, 3.8, 0.5);
      const ug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2), glowMat(0xff2a1a, 0.6));
      ug.rotation.x = -Math.PI / 2;
      ug.position.y = 0.03;
      g.add(ug);
      const gh = sprite(0xffb55e, 6, 3, 0.3);
      gh.position.y = 1;
      g.add(gh);
    }
    return g;
  }
  const parts = [];
  function burst(x, t) {
    for (let i = 0; i < 20; i += 1) {
      let c = t >= 3 ? 0xff5a3c : 0xffd36e;
      if (i % 3 === 0) c = 0xffffff;
      const sp2 = sprite(c, 0.5, 0.5, 1);
      sp2.position.set(x, 1.1, 6.7);
      scene.add(sp2);
      const a = rnd() * Math.PI * 2;
      const v = 1.5 + rnd() * 3;
      parts.push({
        s: sp2,
        vx: Math.cos(a) * v,
        vy: 2 + rnd() * 3,
        vz: Math.sin(a) * v * 0.5,
        life: 1,
      });
    }
  }

  /* the one vehicle: cruises the street, parks outside the account last worked on */
  const V = {
    g: null, tier: -1, x: -22, z: 8.9, mode: 'cruise', wait: 2, speed: 2.8, target: null, tx: 0, burst: false, lap: false, idle: 0, tipT: 0, pop: 0,
  };
  function setModel(t) {
    if (V.g) scene.remove(V.g);
    V.g = mkCar(t);
    V.tier = t;
    V.g.userData.van = true;
    V.g.position.set(V.x, 0, V.z);
    scene.add(V.g);
    V.pop = 0.5;
  }
  setModel(1);
  if (REDUCED) {
    V.x = 9;
    V.wait = 0;
  }
  HERO.focus = (id, dir) => {
    const b = HERO.b[id];
    if (!b) return;
    const t = tier(id);
    const same = V.target === id;
    V.idle = 0;
    V.target = id;
    V.tx = b.x;
    if (t !== V.tier) setModel(t);
    if (dir > 0) V.burst = true;
    if (REDUCED) {
      V.x = V.tx;
      V.z = 6.7;
      V.mode = 'parked';
      if (V.burst) {
        burst(V.x, V.tier);
        V.burst = false;
      }
      V.tipT = 7;
      return;
    }
    if (V.mode === 'parked' && same) {
      if (V.burst) {
        burst(V.x, V.tier);
        V.burst = false;
      }
      V.tipT = 7;
      return;
    }
    V.mode = 'toPark';
    V.wait = 0;
    V.lap = false;
  };

  const v3 = new THREE.Vector3();
  function vehicleUpdate(dt, t, W, H) {
    const fast = 9;
    if (!REDUCED) {
      if (V.mode === 'cruise') {
        if (V.wait > 0) V.wait -= dt;
        else {
          V.x += V.speed * (HERO.vanHover ? 0.15 : 1) * dt;
          V.z = damp(V.z, 8.9, 3, dt);
          if (V.x > 24) {
            V.x = -22;
            if (V.lap) {
              V.mode = 'toPark';
              V.lap = false;
            } else {
              V.wait = 6 + rnd() * 3;
              state.tip = (state.tip + 1) % Math.max(1, tips.length);
            }
          }
        }
      } else if (V.mode === 'toPark') {
        const dist = V.tx - V.x;
        if (dist < -0.3) {
          V.x += fast * dt;
          V.z = damp(V.z, 8.9, 4, dt);
          if (V.x > 24) V.x = -22;
        } else if (dist > 6) {
          V.x += fast * dt;
          V.z = damp(V.z, 8.9, 4, dt);
        } else {
          const st = Math.max(0.8, dist * 2.4) * dt;
          V.z = damp(V.z, 6.7, 4, dt);
          if (dist <= st) {
            V.x = V.tx;
            V.mode = 'parked';
            V.idle = 0;
            V.tipT = 7;
            if (V.burst) {
              burst(V.x, V.tier);
              V.burst = false;
            }
          } else V.x += st;
        }
      } else {
        V.z = damp(V.z, 6.7, 4, dt);
        V.idle += dt;
        if (V.tipT > 0) V.tipT -= dt;
        if (V.idle > 35) {
          V.mode = 'cruise';
          V.lap = true;
          V.wait = 0;
        }
      }
    }
    const { g } = V;
    g.position.set(V.x, (V.mode === 'parked' && !REDUCED) ? 0.015 * Math.sin(t * 4) : 0, V.z);
    if (V.pop > 0) {
      V.pop -= dt;
      const sc = 1 - Math.max(0, V.pop) * 0.8;
      g.scale.set(sc, sc, sc);
    } else g.scale.set(1, 1, 1);
    let txt = null;
    if (V.mode === 'parked' && V.tipT > 0) txt = parkTip(V.target);
    else if (V.mode === 'cruise' && V.wait <= 0 && V.x > -13 && V.x < 13) txt = tips[state.tip] || null;
    if (REDUCED && !txt) txt = V.target ? parkTip(V.target) : tips[state.tip] || null;
    if (txt) {
      v3.set(V.x - 0.4, 2.6, V.z).project(camera);
      if (v3.z < 1) {
        tipEl.hidden = false;
        if (tipEl.textContent !== txt) tipEl.textContent = txt;
        tipEl.style.left = '0';
        tipEl.style.top = '0';
        tipEl.style.transform = `translate(${((v3.x * 0.5 + 0.5) * W - 34).toFixed(1)}px,${((-v3.y * 0.5 + 0.5) * H - 4).toFixed(1)}px) translate(0,-100%)`;
      } else tipEl.hidden = true;
    } else tipEl.hidden = true;
    for (let j = parts.length - 1; j >= 0; j -= 1) {
      const q = parts[j];
      q.life -= dt * 1.1;
      q.vy -= 6 * dt;
      q.s.position.x += q.vx * dt;
      q.s.position.y = Math.max(0.1, q.s.position.y + q.vy * dt);
      q.s.position.z += q.vz * dt;
      q.s.material.opacity = Math.max(0, q.life);
      if (q.life <= 0) {
        scene.remove(q.s);
        parts.splice(j, 1);
      }
    }
  }

  /* picking */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pm = { x: 0, y: 0 };
  const tlist = () => [moon, V.g, ...ORDER.map((id) => HERO.b[id].T.mesh)];
  function owner(obj) {
    let o = obj;
    while (o) {
      const u = o.userData;
      if (u && (u.id || u.van || u.moon)) return u;
      o = o.parent;
    }
    return null;
  }
  function pickAt(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(tlist(), true);
    return hit.length ? owner(hit[0].object) : null;
  }
  wrap.addEventListener('pointermove', (ev) => {
    if (T) return;
    const r = wrap.getBoundingClientRect();
    pm.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    pm.y = ((ev.clientY - r.top) / r.height) * 2 - 1;
    const o = pickAt(ev);
    HERO.hover = (o && o.id) || null;
    HERO.vanHover = !!(o && o.van);
    canvas.style.cursor = o ? 'pointer' : 'default';
  });
  wrap.addEventListener('pointerleave', () => {
    pm.x = 0;
    pm.y = 0;
    HERO.hover = null;
    HERO.vanHover = false;
  });
  canvas.addEventListener('click', (ev) => {
    const o = pickAt(ev);
    if (!o) return;
    if (o.id) pick(o.id);
    else if (o.van) vanEgg();
    else if (o.moon) moonEgg();
  });

  /* sizing */
  let aspect = 1.6;
  function fit() {
    const w = wrap.clientWidth;
    const ht = wrap.clientHeight;
    if (!w || !ht) return;
    renderer.setSize(w, ht, false);
    aspect = w / ht;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
  else window.addEventListener('resize', fit);
  fit();

  /* loop */
  const cur = new THREE.Vector3(0, 6, 26);
  const look = new THREE.Vector3(0, 3.8, 0);
  let simT = 0;
  function step(dt, noRender, time) {
    let t = time;
    if (T) {
      simT += dt;
      t = simT;
    }
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    const sel = HERO.b[state.acct];
    const story = state.pane === 'story';
    if (HERO.allOn > 0) HERO.allOn -= dt;
    const baseZ = Math.min(50, 26 * Math.max(1, 1.55 / aspect));
    let dx = 0;
    let dz = 0;
    let dy = 0;
    let lx = 0;
    let ly = 0;
    if (sel) {
      dx = sel.x * 0.45;
      lx = sel.x * 0.75;
      ly = sel.h * 0.1;
      dz = -(story ? 5.5 : 2.5);
      dy = story ? -1 : -0.4;
    }
    const drift = REDUCED || T ? 0 : Math.sin(t * 0.13) * 1.1;
    cur.x = damp(cur.x, dx + drift + pm.x * 1.6, 2.2, dt);
    cur.y = damp(cur.y, 6 + dy - pm.y * 0.7, 2.2, dt);
    cur.z = damp(cur.z, baseZ + dz, 2.2, dt);
    look.x = damp(look.x, lx, 2.2, dt);
    look.y = damp(look.y, 3.8 + ly, 2.2, dt);
    camera.position.copy(cur);
    camera.lookAt(look);
    ORDER.forEach((id) => {
      const b = HERO.b[id];
      const isSel = id === state.acct;
      const isHover = HERO.hover === id;
      let target = b.base;
      if (HERO.allOn > 0) target = 1.02;
      else if (isSel) target = story ? 1.02 : 0.92;
      b.cur = damp(b.cur, target, 3.2, dt);
      if (Math.abs(b.cur - b.drawn) > 0.012) {
        b.T.fac.draw(b.cur);
        b.drawn = b.cur;
      }
      if (b.pulse > 0) b.pulse -= dt;
      const pu = b.pulse > 0 ? Math.sin(b.pulse * 9) * 0.5 + 0.5 : 0;
      const selGlow = isSel ? 0.3 + (REDUCED ? 0 : 0.12 * Math.sin(t * 3)) : 0;
      b.T.side.emissiveIntensity = 1.0 + selGlow + pu * 0.8;
      const eo = b.edges.material;
      eo.opacity = damp(eo.opacity, (isSel || isHover || b.pulse > 0) ? 0.95 : 0.28, 6, dt);
      let edge = 0x4b8fe0;
      if (isSel || b.pulse > 0) edge = 0x9cc8ff;
      else if (isHover) edge = 0x7db6ff;
      eo.color.set(edge);
      b.halo.material.opacity = 0.06 + 0.3 * b.cur + pu * 0.2;
      b.pool.material.opacity = 0.06 + 0.32 * b.cur;
      const beamOn = isSel && story ? 0.14 + (REDUCED ? 0 : 0.03 * Math.sin(t * 4)) : 0;
      b.beam.material.opacity = damp(b.beam.material.opacity, beamOn, 4, dt);
      const blink = Math.sin(t * 2.4 + b.phase) * 0.5 + 0.5;
      b.beacon.material.opacity = REDUCED ? 0.8 : 0.35 + 0.6 * blink;
      if (isSel) spot.position.set(b.x, b.h + 2.2, 4);
    });
    let spotOn = 0;
    if (sel) spotOn = story ? 3 : 1.4;
    spot.intensity = damp(spot.intensity, spotOn, 4, dt);
    vehicleUpdate(dt, t, W, H);
    KIT.update(dt, t, HLV, -1, null);
    ORDER.forEach((id) => {
      const b = HERO.b[id];
      v3.set(b.x, b.h + 1.5, 0).project(camera);
      if (!b.tag || wrap.classList.contains('nogl')) return;
      b.tag.style.transform = `translate(${((v3.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-v3.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(-50%,-100%)`;
    });
    stars.rotation.y += REDUCED ? 0 : dt * 0.004;
    if (!noRender) renderer.render(scene, camera);
  }

  if (T) {
    window.BTA_TEST.hero = {
      screen(k) {
        let p = null;
        if (k === 'moon') p = moon.position.clone();
        else if (k === 'van') p = V.g.position.clone().setY(0.8);
        else if (HERO.b[k]) p = new THREE.Vector3(HERO.b[k].x, HERO.b[k].h * 0.5, 0);
        if (!p) return null;
        p.project(camera);
        const r = canvas.getBoundingClientRect();
        return {
          x: r.left + (p.x * 0.5 + 0.5) * r.width,
          y: r.top + (-p.y * 0.5 + 0.5) * r.height,
        };
      },
    };
  }
  addScene(step);
  startLoop(THREE, step, { target: wrap, test: !!T });
}

/*
 * Returns at once so the section shows and the next sections load; the block waits for the portal
 * (and for its own size) in the background. EDS keeps a section hidden until its blocks decorate.
 */
export default function decorate(block) {
  const config = readBlockConfig(block);
  block.replaceChildren();
  init(block, config).catch((err) => {
    // eslint-disable-next-line no-console
    console.error('bta-skyline failed', err);
  });
}
