/*
 * Shared city scene for the intro game and the portal skyline: renderer, dusk sky shader, stars,
 * moon, fog, ground, lights, canvas-painted facades and towers.
 *
 * The prototype duplicated this code between the two scenes with slightly different numbers. The
 * numbers live in PRESETS so the two scenes stay identical to the prototype, and cannot drift
 * apart. Ported line for line: keep the order in which objects are created, because render order
 * and the seeded test mode depend on it. A scene is built in this order:
 *
 *   const city = createCity(THREE, canvas, { preset, reduced, rand });
 *   const kit = StreetKit(THREE, city.scene, { sprite: city.sprite, GLOW: city.GLOW, ... });
 *   kit.ground();
 *   city.addLights();
 *   city.addBackground();
 *   ...account towers via city.tower() and city.footprint()
 *
 * Colours mirror styles/bta-tokens.css.
 */

export const FOG = { color: 0x3a3568, density: 0.013 };
export const WINDOW_PALETTE = ['#ffd36e', '#ffe6a6', '#ffb85c', '#ffd9a0', '#cfe6ff'];
export const EDGE_COLOR = 0x4b8fe0;

export const PRESETS = {
  game: {
    fov: 36,
    far: 700,
    sky: 450,
    stars: { count: 400, radius: 320 },
    moon: [95, 72, -260],
    ground: [520, 280],
    fill: 0.5,
    glowy: 1,
    background: {
      count: 24, x0: -52, span: 104, z0: -9, clearX: 14, clearZ: -12, lit0: 0.14, lit: 0.28,
    },
  },
  hero: {
    fov: 38,
    far: 600,
    sky: 400,
    stars: { count: 300, radius: 300 },
    moon: [95, 70, -250],
    ground: [500, 260],
    fill: 0.45,
    glowy: 1.05,
    spot: true,
    background: {
      count: 22, x0: -48, span: 96, z0: -8, clearX: 12, clearZ: -11, lit0: 0.16, lit: 0.3,
    },
  },
};

const SKY_VERTEX = 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// Horizon (0.95, 0.45, 0.40), mid (0.17, 0.20, 0.47), top (0.03, 0.05, 0.14).
const SKY_FRAGMENT = 'varying vec3 vP;void main(){float h=clamp(vP.y,0.,1.);vec3 hor=vec3(.95,.45,.40);vec3 mid=vec3(.17,.20,.47);vec3 top=vec3(.03,.05,.14);vec3 c=mix(hor,mid,smoothstep(0.,.2,h));c=mix(c,top,smoothstep(.16,.7,h));gl_FragColor=vec4(c,1.);}';

/** Exponential smoothing towards b at rate k. */
export function damp(a, b, k, dt) {
  return a + (b - a) * (1 - Math.exp(-k * dt));
}

/** Stable pseudo-random value in [0, 1) for a pair of numbers. Drives window patterns. */
export function rankFor(a, b) {
  const x = Math.sin(a * 91.7 + b * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Size and position of account building i (0 to 5) whose value is rel of the largest. */
export function footprint(i, rel) {
  return { w: 3 + rel * 0.8, h: 3.2 + rel * 6.2, x: (i - 2.5) * 4.5 };
}

/** Renderer with every setting from the prototype. */
export function createRenderer(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  return renderer;
}

/** Radial white glow texture shared by every additive sprite. */
function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Builds renderer, scene, camera, sky, stars, moon and ground for a preset.
 * @param {object} opts { preset: 'game' | 'hero', reduced, rand }
 *   rand is the random source for the star field (seeded in test mode).
 */
export function createCity(THREE, canvas, opts = {}) {
  const P = PRESETS[opts.preset] || PRESETS.game;
  const rand = opts.rand || Math.random;
  const renderer = createRenderer(THREE, canvas);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG.color, FOG.density);
  const camera = new THREE.PerspectiveCamera(P.fov, 1.6, 0.1, P.far);

  const GLOW = glowTexture(THREE);
  const sprite = (color, sx, sy, op) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: GLOW,
      color,
      transparent: true,
      opacity: op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }));
    s.scale.set(sx, sy, 1);
    return s;
  };

  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(P.sky, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    }),
  ));

  const { count, radius } = P.stars;
  const sp = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(0.15 + rand() * 0.85);
    sp[i * 3] = radius * Math.sin(ph) * Math.cos(th);
    sp[i * 3 + 1] = radius * Math.cos(ph);
    sp[i * 3 + 2] = radius * Math.sin(ph) * Math.sin(th);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.85,
    fog: false,
    depthWrite: false,
  }));
  scene.add(stars);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(5, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xf3efe0, fog: false }),
  );
  moon.position.set(...P.moon);
  moon.userData.moon = true;
  scene.add(moon);
  const moonHalo = sprite(0xf3efe0, 60, 60, 0.5);
  moonHalo.position.copy(moon.position);
  scene.add(moonHalo);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(P.ground[0], P.ground[1]),
    new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.4, metalness: 0.5 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -60;
  scene.add(ground);

  const city = {
    THREE,
    renderer,
    scene,
    camera,
    GLOW,
    sprite,
    stars,
    moon,
    moonHalo,
    ground,
    preset: P,
    spot: null,
  };

  /** Ambient, warm rim and cool fill lights. The hero preset also gets a gold spot light. */
  city.addLights = () => {
    scene.add(new THREE.AmbientLight(0x7a90d0, 0.6));
    const rim = new THREE.DirectionalLight(0xff9a7a, 0.9);
    rim.position.set(-25, 14, -40);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0x7d9bff, P.fill);
    fill.position.set(12, 22, 34);
    scene.add(fill);
    if (P.spot) {
      city.spot = new THREE.PointLight(0xffd36e, 0, 22, 2);
      scene.add(city.spot);
    }
  };

  /** Facade with window canvases; draw(frac) lights that fraction of windows. */
  function Facade(cols, rows, seed) {
    const cw = 44;
    const ch = 54;
    const W = cols * cw;
    const H = rows * ch;
    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bx = b.getContext('2d');
    bx.fillStyle = '#16233d';
    bx.fillRect(0, 0, W, H);
    for (let r = 0; r < rows; r += 1) {
      bx.fillStyle = '#223557';
      bx.fillRect(0, r * ch, W, 2);
      for (let c = 0; c < cols; c += 1) {
        bx.fillStyle = '#0a1326';
        bx.fillRect(c * cw + 8, r * ch + 12, cw - 16, ch - 24);
      }
    }
    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ex = e.getContext('2d');
    this.map = new THREE.CanvasTexture(b);
    this.em = new THREE.CanvasTexture(e);
    this.map.encoding = THREE.sRGBEncoding;
    this.em.encoding = THREE.sRGBEncoding;
    const { em } = this;
    this.draw = (frac) => {
      ex.fillStyle = '#000';
      ex.fillRect(0, 0, W, H);
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const i = r * cols + c;
          if (rankFor(seed, i) < frac) {
            ex.fillStyle = WINDOW_PALETTE[Math.floor(rankFor(seed + 7, i) * WINDOW_PALETTE.length)];
            ex.fillRect(c * cw + 8, r * ch + 12, cw - 16, ch - 24);
          }
        }
      }
      em.needsUpdate = true;
    };
  }

  let roofMat = null;

  /**
   * Adds a tower of size w x h x d at (x, z) with a fraction of windows lit.
   * glowy towers (the accounts) glow brighter than the background.
   */
  city.tower = (w, h, d, x, z, seed, frac, glowy) => {
    if (!roofMat) roofMat = new THREE.MeshStandardMaterial({ color: 0x0f1a2e, roughness: 0.8 });
    const rows = Math.max(4, Math.round(h * 2.1));
    const cols = Math.max(3, Math.round(w * 1.5));
    const f = new Facade(cols, rows, seed);
    f.draw(frac);
    const side = new THREE.MeshStandardMaterial({
      map: f.map,
      emissiveMap: f.em,
      emissive: 0xffffff,
      emissiveIntensity: glowy ? P.glowy : 0.8,
      roughness: 0.5,
      metalness: 0.4,
    });
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(geo, [side, side, roofMat, roofMat, side, side]);
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.6, d * 0.62), roofMat);
    crown.position.set(x, h + 0.3, z);
    scene.add(crown);
    return {
      mesh, fac: f, side, geo, w, h, d, x, z,
    };
  };

  /** The anonymous background skyline behind the account towers. */
  city.addBackground = () => {
    const B = P.background;
    for (let k = 0; k < B.count; k += 1) {
      const bw = 2.4 + rankFor(k, 1) * 2.8;
      const bh = 4 + rankFor(k, 2) * 13;
      const bx = B.x0 + rankFor(k, 3) * B.span;
      let bz = B.z0 - rankFor(k, 4) * 24;
      if (Math.abs(bx) < B.clearX && bz > B.clearZ) bz -= 8;
      city.tower(bw, bh, bw, bx, bz, k + 40, B.lit0 + rankFor(k, 5) * B.lit, false);
    }
  };

  /** Blue edge lines around a tower from city.tower(). */
  city.edges = (T) => {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(T.geo),
      new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.3 }),
    );
    edges.position.copy(T.mesh.position);
    scene.add(edges);
    return edges;
  };

  return city;
}

/**
 * Runs step(dt, noRender, t) once per animation frame. Pauses while `target` is off screen or the
 * tab is hidden. In test mode every frame calls step(0) so time only moves through BTA_TEST.step.
 * Returns { stop() }.
 */
export function startLoop(THREE, step, { target, test } = {}) {
  const clock = new THREE.Clock();
  let alive = true;
  let onScreen = true;
  let running = false;
  const frame = () => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (test) step(0, false);
    else step(Math.min(clock.getDelta(), 0.05), false, clock.elapsedTime);
  };
  const sync = () => {
    const want = alive && onScreen && document.visibilityState !== 'hidden';
    if (want && !running) {
      running = true;
      clock.getDelta();
      frame();
    } else if (!want) running = false;
  };
  let io = null;
  if (target && window.IntersectionObserver) {
    io = new IntersectionObserver((en) => {
      onScreen = en[0].isIntersecting;
      sync();
    }, { threshold: 0 });
    io.observe(target);
  }
  document.addEventListener('visibilitychange', sync);
  sync();
  return {
    stop() {
      alive = false;
      sync();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    },
  };
}
