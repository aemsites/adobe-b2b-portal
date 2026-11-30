/*
 * Opt-in deterministic mode for visual parity tests: ?bta-test=1[&bta-t=8][&bta-seed=1].
 * Mirrors the mode added to prototype/sko-portal.html in Phase 0, so blocks and prototype can be
 * captured in the same states. Off unless the flag is set.
 *
 * In test mode each 3D scene replaces its wall clock with fixed 1/60 s steps. A scene registers
 * its step function with addScene(); it is advanced bta-t seconds straight away and afterwards
 * only through window.BTA_TEST.step(seconds).
 */

/** mulberry32: small seeded PRNG. */
/* eslint-disable no-bitwise */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

let state;

function init() {
  const q = new URLSearchParams(window.location.search);
  if (q.get('bta-test') !== '1') return null;
  const tq = parseFloat(q.get('bta-t'));
  const T = {
    t0: Number.isNaN(tq) ? 8 : Math.max(0, tq),
    seed: parseInt(q.get('bta-seed'), 10) || 1,
    dt: 1 / 60,
    scenes: [],
  };
  // Runs `sec` seconds of fixed steps; only the last step renders.
  T.run = (scene, sec) => {
    const n = Math.round(sec / T.dt);
    for (let i = 0; i < n; i += 1) scene.step(T.dt, i < n - 1);
    if (!n) scene.step(0, false);
  };
  window.BTA_TEST = {
    step(sec) {
      T.scenes.forEach((s) => { if (s.alive()) T.run(s, sec); });
    },
  };
  return T;
}

/** Returns { t0, seed, dt } in test mode, otherwise null. */
export function testMode() {
  if (state === undefined) state = typeof window === 'undefined' ? null : init();
  return state;
}

/**
 * Registers a scene's step(dt, noRender) function and advances it to bta-t at once.
 * alive() tells the harness whether the scene still exists.
 */
export function addScene(step, alive = () => true) {
  const T = testMode();
  if (!T) return;
  const scene = { step, alive };
  T.scenes.push(scene);
  T.run(scene, T.t0);
}

/** Math.random outside test mode, a seeded generator (seed + offset) inside it. */
export function random(offset = 0) {
  const T = testMode();
  return T ? seeded(T.seed + offset) : Math.random;
}
