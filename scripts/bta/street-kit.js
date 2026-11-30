/*
 * StreetKit: the shared street used by the intro game and the portal skyline. It builds the
 * sidewalk, road, pedestrians, per-building reactions, neon rings and bursts.
 *
 * Ported line for line from prototype/sko-portal.html. Keep the order of every random call and
 * every object creation: the seeded test mode depends on both, and the visual parity check
 * compares against the prototype pixel for pixel.
 *
 * Levels (`lv`) are [round][buildingIndex] impact totals, capped at 4 per building and round.
 */

/** Round colours: seen (cyan), preferred (violet), chosen (gold). Mirrors bta-tokens.css. */
export const ROUND_COLORS = [0x6fd6ff, 0xc3a2ff, 0xffd36e];

const PEOPLE_COLORS = [
  0xe86f5a, 0x4b9cf5, 0x4cc790, 0xf0a43a, 0xec6bb0, 0xe6e9f2, 0x9aa7b3, 0x8f5fe0, 0x3ec5bf,
];
const SKIN_COLORS = [0xf1c9a5, 0xd9a27a, 0xa86f4c, 0x6e4630, 0xf6dcc2];

function damp(a, b, k, dt) {
  return a + (b - a) * (1 - Math.exp(-k * dt));
}

function L(lv, r, i) {
  return Math.min(4, (lv && lv[r] && lv[r][i]) || 0);
}

/**
 * @param {object} THREE the Three.js r128 namespace
 * @param {object} scene
 * @param {object} o { sprite, GLOW, reduced, people, walkers, rand }
 *   rand is the random source; pass a seeded generator in test mode, Math.random otherwise.
 *   When o.seeded is true, update() ignores zero-length frames so idle redraws never consume
 *   random numbers.
 */
export default function StreetKit(THREE, scene, o) {
  const RCH = ROUND_COLORS;
  const { sprite, GLOW } = o;
  const RED = !!o.reduced;
  const rand = o.rand || Math.random;
  const K = { B: [], P: [], stats: { watch: 0, inside: 0, bags: 0 } };
  const anims = [];
  const parts = [];
  let spawnAcc = 0;

  K.ground = () => {
    const walk = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x1a2540, roughness: 0.6, metalness: 0.3 }),
    );
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(0, 0.01, 3.7);
    scene.add(walk);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(520, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x34446a, roughness: 0.5 }),
    );
    curb.position.set(0, 0.04, 5.65);
    scene.add(curb);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x080c18, roughness: 0.25, metalness: 0.7 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 8.35);
    scene.add(road);
    const dc = document.createElement('canvas');
    dc.width = 64;
    dc.height = 4;
    const dg = dc.getContext('2d');
    dg.fillStyle = '#cdd6ea';
    dg.fillRect(0, 0, 32, 4);
    const tx = new THREE.CanvasTexture(dc);
    tx.wrapS = THREE.RepeatWrapping;
    tx.repeat.set(130, 1);
    tx.magFilter = THREE.NearestFilter;
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 0.12),
      new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.7 }),
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.02, 8.35);
    scene.add(dash);
  };

  /** Registers a building { x, w, h } and adds its door, beam, crown and pool. */
  K.add = (b) => {
    const { x, w, h } = b;
    b.kDoorMat = new THREE.MeshBasicMaterial({ color: 0x0a1326 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.35), b.kDoorMat);
    door.position.set(x, 0.68, w / 2 + 0.012);
    scene.add(door);
    b.kDoorGlow = sprite(0xc3a2ff, 3.2, 2.4, 0);
    b.kDoorGlow.position.set(x, 0.8, w / 2 + 0.35);
    scene.add(b.kDoorGlow);
    const bgeo = new THREE.CylinderGeometry(0.18, 1.5, 18, 24, 1, true);
    bgeo.translate(0, 9, 0);
    b.kBeam = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({
      color: 0x6fd6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }));
    b.kBeam.position.set(x, h + 0.6, 0);
    scene.add(b.kBeam);
    b.kCrown = sprite(0xffd36e, w * 2.4, w * 1.8, 0);
    b.kCrown.position.set(x, h + 1.1, 0);
    scene.add(b.kCrown);
    b.kPool = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, 4.2), new THREE.MeshBasicMaterial({
      map: GLOW,
      color: 0x6fd6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    b.kPool.rotation.x = -Math.PI / 2;
    b.kPool.position.set(x, 0.03, 3.2);
    scene.add(b.kPool);
    b.kBands = 0;
    b.rc = 0;
    b.a2 = 0;
    b.a3 = 0;
    b.inside = 0;
    b.bags = 0;
    b.watchN = 0;
    b.kIdx = K.B.length;
    K.B.push(b);
  };

  /** Adds a neon ring in round r's colour. Strength s sets thickness and glow. */
  K.ring = (b, r, instant, strength) => {
    const s = strength || 1.5;
    const k = b.kBands;
    b.kBands += 1;
    const y = Math.min(b.h - 0.35, b.h * (0.11 + 0.075 * k));
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.08, 0.05 + 0.08 * s, b.w + 0.08),
      new THREE.MeshBasicMaterial({ color: RCH[r], fog: false }),
    );
    band.position.set(b.x, y, 0);
    scene.add(band);
    if (instant || RED) band.scale.set(1, 1, 1);
    else {
      band.scale.set(0.02, 1, 0.02);
      anims.push({ m: band, t: 0 });
    }
    const gl = sprite(RCH[r], b.w * 2.2, 0.9, 0.12 + 0.16 * s);
    gl.position.set(b.x, y, b.w / 2 + 0.2);
    scene.add(gl);
    b.kPool.material.color.setHex(RCH[r]);
  };

  /** Fires 12 + 12 * s sparks from the facade. */
  K.burst = (b, r, strength) => {
    const nn = Math.round(12 + 12 * (strength || 1.5));
    for (let i = 0; i < nn; i += 1) {
      const c = i % 3 === 0 ? 0xffffff : RCH[r];
      const sp = sprite(c, 0.45, 0.45, 1);
      sp.position.set(b.x + (rand() - 0.5) * b.w, b.h * 0.5 + rand() * b.h * 0.4, b.w / 2 + 0.3);
      scene.add(sp);
      const a = rand() * Math.PI * 2;
      const v = 1.5 + rand() * 3;
      parts.push({
        s: sp,
        vx: Math.cos(a) * v,
        vy: 1.5 + rand() * 3,
        vz: 0.6 + rand() * 1.6,
        life: 1,
      });
    }
  };

  /* people */
  const bodyG = new THREE.CylinderGeometry(0.13, 0.18, 0.56, 10);
  bodyG.translate(0, 0.44, 0);
  const headG = new THREE.SphereGeometry(0.12, 12, 10);
  headG.translate(0, 0.86, 0);
  const bagG = new THREE.BoxGeometry(0.22, 0.24, 0.1);
  const bodyM = PEOPLE_COLORS.map((c) => new THREE.MeshStandardMaterial({
    color: c,
    roughness: 0.6,
    metalness: 0.1,
    emissive: c,
    emissiveIntensity: 0.18,
  }));
  const skinM = SKIN_COLORS.map((c) => new THREE.MeshStandardMaterial({
    color: c,
    roughness: 0.7,
    emissive: c,
    emissiveIntensity: 0.12,
  }));
  const bagM = [
    new THREE.MeshBasicMaterial({ color: 0xffd36e }),
    new THREE.MeshBasicMaterial({ color: 0xff7a59 }),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  ];
  const { P } = K;
  const N = o.people || 170;
  for (let q = 0; q < N; q += 1) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyG, bodyM[q % bodyM.length]));
    g.add(new THREE.Mesh(headG, skinM[(q * 7) % skinM.length]));
    const bag = new THREE.Mesh(bagG, bagM[q % 3]);
    bag.position.set(0.22, 0.34, 0);
    bag.visible = false;
    g.add(bag);
    const mark = sprite(0x6fd6ff, 0.55, 0.55, 0);
    mark.position.y = 1.22;
    g.add(mark);
    g.visible = false;
    scene.add(g);
    P.push({
      g, bag, mark, st: 'off', x: 0, z: 0, dir: 1, sp: 1, b: -1, tx: 0, tz: 0, t: 0, hd: 0, ph: rand() * 6.28,
    });
  }

  function off(p) {
    p.st = 'off';
    p.g.visible = false;
    p.bag.visible = false;
    p.g.scale.set(1, 1, 1);
    p.b = -1;
    p.mark.material.opacity = 0;
  }

  function spawn(p, edge) {
    p.st = 'walk';
    p.dir = rand() < 0.5 ? 1 : -1;
    p.x = edge ? -p.dir * (31 + rand() * 4) : -30 + rand() * 60;
    p.z = 2.4 + rand() * 2.6;
    p.sp = 1.1 + rand() * 0.8;
    p.b = -1;
    p.bag.visible = false;
    p.g.scale.set(1, 1, 1);
    p.g.visible = true;
  }

  function freeP() {
    return P.find((p) => p.st === 'off') || null;
  }

  function nearestWalker(x, r) {
    let best = null;
    let bd = r;
    P.forEach((p) => {
      if (p.st !== 'walk' || p.bag.visible) return;
      const d = Math.abs(p.x - x);
      if (d < bd) {
        bd = d;
        best = p;
      }
    });
    return best;
  }

  function watcherOf(bi) {
    let best = null;
    let bt = -1;
    P.forEach((p) => {
      if (p.st === 'watch' && p.b === bi && p.t > bt) {
        bt = p.t;
        best = p;
      }
    });
    return best;
  }

  function moveTo(p, tx, tz, v, dt) {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001) p.hd = Math.atan2(dx, dz);
    const s = v * dt;
    if (d <= s) {
      p.x = tx;
      p.z = tz;
      return true;
    }
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
    return false;
  }

  for (let q = 0; q < (o.walkers || 38); q += 1) spawn(P[q], false);

  /** Moves every pedestrian and building reaction forward by dt seconds at time t. */
  K.update = (dt, t, lv, hot, hotCol) => {
    if (o.seeded && !(dt > 0)) return;
    const { B } = K;
    let walkers = 0;
    let watchAll = 0;
    const cnt = B.map(() => 0);
    for (let i = 0; i < P.length; i += 1) {
      const p = P[i];
      if (p.st !== 'off') {
        let mv = false;
        let face = p.hd;
        let mo = 0;
        let mc = null;
        let gone = false;
        if (p.st === 'walk') {
          p.x += p.dir * p.sp * dt;
          mv = true;
          face = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (Math.abs(p.x) > 36) {
            off(p);
            gone = true;
          } else if (!p.bag.visible) walkers += 1;
        } else if (p.st === 'toSpot') {
          if (moveTo(p, p.tx, p.tz, p.sp * 1.5, dt)) {
            p.st = 'watch';
            p.t = 0;
          }
          mv = true;
          face = p.hd;
          cnt[p.b] += 1;
          mo = 0.5;
          mc = 0x6fd6ff;
        } else if (p.st === 'watch') {
          p.t += dt;
          face = Math.PI;
          cnt[p.b] += 1;
          watchAll += 1;
          mo = 0.65 + 0.3 * Math.sin(t * 4 + p.ph);
          mc = 0x6fd6ff;
        } else if (p.st === 'toDoor') {
          const b = B[p.b];
          if (moveTo(p, p.tx, b.w / 2 + 0.18, p.sp * 2.1, dt)) {
            p.st = 'in';
            p.t = 0;
          }
          mv = true;
          face = p.hd;
          mo = 0.8;
          mc = 0xc3a2ff;
        } else if (p.st === 'in') {
          p.t += dt;
          const s1 = Math.max(0, 1 - p.t / 0.35);
          p.g.scale.set(s1, s1, s1);
          mo = 0.8 * s1;
          mc = 0xc3a2ff;
          if (s1 <= 0) {
            B[p.b].inside += 1;
            K.stats.inside += 1;
            off(p);
            gone = true;
          }
        } else if (p.st === 'out') {
          p.t += dt;
          const s2 = Math.min(1, 0.3 + p.t * 2);
          p.g.scale.set(s2, s2, s2);
          mv = true;
          face = p.hd;
          mo = Math.max(0, 0.9 - p.t * 0.6);
          mc = 0xffd36e;
          if (moveTo(p, p.tx, p.tz, p.sp * 1.2, dt)) {
            p.st = 'walk';
            p.dir = p.x < B[p.b].x ? -1 : 1;
          }
        }
        if (!gone) {
          p.g.position.set(p.x, mv && !RED ? Math.abs(Math.sin(t * 9 + p.ph)) * 0.06 : 0, p.z);
          p.g.rotation.y = face;
          if (p.st === 'walk' && p.bag.visible) {
            mo = 0.35;
            mc = 0xffd36e;
          }
          p.mark.material.opacity = damp(p.mark.material.opacity, mo, 6, dt);
          if (mc !== null) p.mark.material.color.setHex(mc);
        }
      }
    }
    K.stats.watch = watchAll;
    let swarm = 0;
    B.forEach((b) => {
      const k = b.kIdx;
      const l1 = L(lv, 0, k);
      const l2 = L(lv, 1, k);
      const l3 = L(lv, 2, k);
      const tot = l1 + l2 + l3;
      const isHot = hot === k;
      b.watchN = cnt[k];
      const want = Math.min(13, l1 * 4 + (l2 ? 2 : 0));
      b.rc -= dt;
      if (cnt[k] < want && b.rc <= 0) {
        const w = nearestWalker(b.x, 10);
        if (w) {
          w.st = 'toSpot';
          w.b = k;
          w.tx = b.x + (rand() - 0.5) * b.w * 1.5;
          w.tz = 2.4 + rand() * 1.6;
          b.rc = 0.12;
        }
      }
      if (l2 > 0) {
        swarm += l2;
        b.a2 += dt * l2 * 0.95;
        while (b.a2 >= 1) {
          b.a2 -= 1;
          const e = watcherOf(k) || nearestWalker(b.x, 12);
          if (e) {
            e.st = 'toDoor';
            e.b = k;
            e.tx = b.x + (rand() - 0.5) * 0.7;
          }
        }
      }
      if (l3 > 0) {
        b.a3 += dt * l3 * 0.75;
        while (b.a3 >= 1) {
          b.a3 -= 1;
          const oo = freeP();
          if (oo) {
            oo.st = 'out';
            oo.b = k;
            oo.t = 0;
            oo.x = b.x + (rand() - 0.5) * 0.6;
            oo.z = b.w / 2 + 0.15;
            oo.tx = b.x + (rand() - 0.5) * 3.2;
            oo.tz = 2.8 + rand() * 1.8;
            oo.sp = 1.1 + rand() * 0.7;
            oo.bag.visible = true;
            oo.g.scale.set(0.3, 0.3, 0.3);
            oo.g.visible = true;
            b.bags += 1;
            K.stats.bags += 1;
          }
        }
      }
      b.kBeam.material.opacity = damp(b.kBeam.material.opacity, l1 * 0.045, 3, dt);
      if (!RED) b.kBeam.rotation.z = Math.sin(t * 0.55 + k * 1.3) * 0.28;
      const doorPulse = RED ? 1 : 0.85 + 0.15 * Math.sin(t * 5 + k);
      const glow = b.kDoorGlow.material;
      glow.opacity = damp(glow.opacity, l2 * 0.24 * doorPulse, 4, dt);
      let door = 0x0a1326;
      if (l3) door = 0xffe2a0;
      else if (l2) door = 0x8f6fe0;
      b.kDoorMat.color.setHex(door);
      const crownPulse = RED ? 1 : 0.8 + 0.2 * Math.sin(t * 3 + k);
      b.kCrown.material.opacity = damp(b.kCrown.material.opacity, l3 * 0.2 * crownPulse, 3, dt);
      if (isHot && hotCol != null) b.kPool.material.color.setHex(hotCol);
      const poolTarget = Math.min(0.4, tot * 0.06) + (isHot ? 0.25 : 0);
      b.kPool.material.opacity = damp(b.kPool.material.opacity, poolTarget, 5, dt);
    });
    const wantWalk = (o.walkers || 38) - 6 + Math.min(40, swarm * 4);
    let rate = 0;
    if (walkers < wantWalk) rate = swarm ? 12 : 6;
    spawnAcc += dt * rate;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      const f2 = freeP();
      if (!f2) break;
      spawn(f2, true);
    }
    for (let i = anims.length - 1; i >= 0; i -= 1) {
      const an = anims[i];
      an.t += dt * 2.6;
      let s3 = Math.min(1, an.t);
      // Math.pow matches the prototype's arithmetic exactly.
      // eslint-disable-next-line no-restricted-properties, prefer-exponentiation-operator
      s3 = 1 - Math.pow(1 - s3, 3);
      an.m.scale.set(Math.max(0.02, s3), 1, Math.max(0.02, s3));
      if (an.t >= 1) anims.splice(i, 1);
    }
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const pt = parts[i];
      pt.life -= dt * 1.1;
      pt.vy -= 5 * dt;
      pt.s.position.x += pt.vx * dt;
      pt.s.position.y = Math.max(0.1, pt.s.position.y + pt.vy * dt);
      pt.s.position.z += pt.vz * dt;
      pt.s.material.opacity = Math.max(0, pt.life);
      if (pt.life <= 0) {
        scene.remove(pt.s);
        parts.splice(i, 1);
      }
    }
  };

  return K;
}
