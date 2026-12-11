// papercraft_film / seasons / seasons_core.js
// Shared 4-Season Panorama Timeline (38.00s), Horizontal Scroll Stride, Moods, Torn-Deckle Ground Sheet & 3D Paper Plane.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { paperMaterial, makeCard } from 'papercraft/lib/paperkit-3d.js';

export const ACT_STRIDE_X = 52;
export const PANORAMA_BOUNDS = { x0: -34, x1: 36, z0: -56, z1: 28 };

export const ACT_TIMELINE = {
  spring: { index: 0, id: 'spring', label: '春', offsetX: 0,               t0: 0.00,  t1: 6.80,  panEnd: 7.70,  seamX: 26 },
  summer: { index: 1, id: 'summer', label: '夏', offsetX: ACT_STRIDE_X,     t0: 7.70,  t1: 16.30, panEnd: 17.20, seamX: 78 },
  autumn: { index: 2, id: 'autumn', label: '秋', offsetX: ACT_STRIDE_X * 2, t0: 17.20, t1: 25.40, panEnd: 26.30, seamX: 130 },
  winter: { index: 3, id: 'winter', label: '冬', offsetX: ACT_STRIDE_X * 3, t0: 26.30, t1: 38.00, panEnd: 38.00, seamX: null },
};

export const TOTAL_DURATION = 38.00;

export const MODES = [
  { key: 'all',    label: '四季连播' },
  { key: 'spring', label: '春' },
  { key: 'summer', label: '夏' },
  { key: 'autumn', label: '秋' },
  { key: 'winter', label: '冬' },
];

export const SEASON_MOODS = {
  spring: {
    key: '#ffe7b8', ki: 3.35, dir: [-0.72, 0.86, 0.68],
    fill: '#f8ebd4', fi: 1.02, sky: '#fff9e6', skyG: '#b2ad84', si: 0.52,
    leak: '#926328', wrap: 0.30, glow: 0.35, lamp: 0,
    post: {
      focusBand: 0.64, ramp: 0.32, maxBlur: 8.2,
      exposure: 0.89, tint: [1.02, 0.99, 0.97], saturation: 1.01, contrast: 1.13, greenDesat: 0.08,
      aoTint: '#5e3e16', shadowTint: '#3b260f', shadowLift: 0.03,
      haze: '#f5ebb8', hazeStart: 38, hazeEnd: 108, hazeAmount: 0.22,
      vignette: 0.03, vignetteColor: '#2a170b',
    },
  },
  summer: {
    key: '#fff0cc', ki: 3.45, dir: [-0.68, 0.90, 0.62],
    fill: '#cbe5f6', fi: 1.05, sky: '#eaf8ff', skyG: '#7caac4', si: 0.62,
    leak: '#3c6e85', wrap: 0.32, glow: 0.45, lamp: 0,
    post: {
      focusBand: 0.62, ramp: 0.32, maxBlur: 8.0,
      exposure: 0.90, tint: [0.99, 1.01, 1.03], saturation: 1.06, contrast: 1.12, greenDesat: 0.04,
      aoTint: '#2b556b', shadowTint: '#1b3d52', shadowLift: 0.03,
      haze: '#d9eff8', hazeStart: 36, hazeEnd: 105, hazeAmount: 0.24,
      vignette: 0.03, vignetteColor: '#122938',
    },
  },
  autumn: {
    key: '#fff2d8', ki: 3.32, dir: [-0.74, 0.80, 0.64],
    fill: '#dce8f4', fi: 1.08, sky: '#fcf6e8', skyG: '#b8aa84', si: 0.58,
    leak: '#8a6b3d', wrap: 0.32, glow: 0.42, lamp: 0,
    post: {
      focusBand: 0.64, ramp: 0.32, maxBlur: 7.8,
      exposure: 0.92, tint: [1.00, 1.00, 0.99], saturation: 0.98, contrast: 1.11, greenDesat: 0.06,
      aoTint: '#5c4624', shadowTint: '#3d301b', shadowLift: 0.035,
      haze: '#f7efd9', hazeStart: 36, hazeEnd: 104, hazeAmount: 0.22,
      vignette: 0.04, vignetteColor: '#2a1d0e',
    },
  },
  winter: {
    key: '#c4d4ff', ki: 1.68, dir: [-0.70, 0.72, 0.65],
    fill: '#6f88cb', fi: 0.80, sky: '#324ea6', skyG: '#1b203d', si: 0.88,
    leak: '#203078', wrap: 0.42, glow: 1.45, lamp: 4.6,
    post: {
      focusBand: 0.64, ramp: 0.32, maxBlur: 7.8,
      exposure: 0.96, tint: [0.98, 0.99, 1.04], saturation: 1.10, contrast: 1.14, greenDesat: 0.06,
      aoTint: '#141d4a', shadowTint: '#101842', shadowLift: 0.045,
      haze: '#101c48', hazeStart: 24, hazeEnd: 82, hazeAmount: 0.58,
      vignette: 0.13, vignetteColor: '#070a1f',
    },
  },
};

export function ensureBeyondGround(H, initialColor = '#dfe4bc') {
  const { THREE, scene, paper } = H;
  const farMap = paper.map.clone();
  farMap.repeat.set(220, 220);
  farMap.needsUpdate = true;
  const beyond = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, 900),
    paperMaterial({ color: initialColor, map: farMap }),
  );
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.set(ACT_STRIDE_X * 1.5, -0.025, 0);
  beyond.receiveShadow = true;
  beyond.name = 'shared_beyond_ground';
  scene.add(beyond);
  return {
    beyond,
    setBeyondColor: (hex) => { beyond.material.color.set(hex); },
  };
}

export function createSeasonGround(H, optsOrColor, drawFn) {
  const opts = typeof optsOrColor === 'string' ? { baseColor: optsOrColor } : (optsOrColor || {});
  const {
    baseColor = '#dfe4bc',
    bounds = PANORAMA_BOUNDS,
    ppu = 21,
    seed = 20,
    deckleLeft = false,
    deckleColor = '#fcf5e3',
    liftY = 0,
  } = opts;
  const { THREE, renderer, paper } = H;
  const G = bounds;
  const gw = G.x1 - G.x0, gd = G.z1 - G.z0;
  const W = Math.round(gw * ppu), Hpx = Math.round(gd * ppu);
  const rnd = P2.rng(seed);
  const PRINT = H.frame?.printScale || 1;
  const AREA0 = 128 * 100;
  const k = Math.min(PRINT, 16000 / Math.max(W, Hpx), Math.sqrt(1.2e8 / (W * Hpx)));
  const dens = (gw * gd) / AREA0;

  const c = document.createElement('canvas');
  c.width = Math.round(W * k);
  c.height = Math.round(Hpx * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, 0, 0);
  const X = (x) => (x - G.x0) * ppu;
  const Z = (z) => (z - G.z0) * ppu;
  g.fillStyle = baseColor;
  g.fillRect(0, 0, W, Hpx);

  const washes = (cols, { scales = [[60, 180, 460, 0.3], [200, 50, 150, 0.2], [700, 10, 34, 0.12]] } = {}) => {
    for (const [n0, r0, r1, a] of scales) {
      for (let i = 0, n = Math.round(n0 * dens); i < n; i++) {
        const x = rnd() * W, y = rnd() * Hpx, r = r0 + rnd() * (r1 - r0);
        const col = cols[Math.floor(rnd() * cols.length)];
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, P2.rgba(col, a * 0.6));
        gr.addColorStop(0.78, P2.rgba(col, a));
        gr.addColorStop(0.9, P2.rgba(P2.shade(col, -0.15), a * 1.2));
        gr.addColorStop(1, P2.rgba(col, 0));
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    }
  };

  const torn = (pts, fill, fringe = 'rgba(255,248,230,0.7)') => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.18));
      for (let m = 0; m < n; m++) {
        const t = m / n, j = (rnd() - 0.5) * 0.12 + Math.sin((x0 + z0 + t * L) * 1.7) * 0.05;
        out.push([x0 + (x1 - x0) * t + j, z0 + (z1 - z0) * t + j]);
      }
    }
    g.beginPath();
    out.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.strokeStyle = fringe; g.lineWidth = 0.15 * ppu; g.stroke();
  };

  const band = (fx, half, z0 = G.z0, z1 = G.z1) => {
    const L = [], R = [];
    for (let z = z0; z <= z1; z += 0.4) {
      const w = half(z), dx = fx(z + 0.2) - fx(z - 0.2), n = Math.hypot(dx, 0.4);
      L.push([fx(z) - (w * 0.4) / n, z + (w * dx) / n]);
      R.push([fx(z) + (w * 0.4) / n, z - (w * dx) / n]);
    }
    return [...L, ...R.reverse()];
  };

  const ribbon = (fx, w, col, z0 = G.z0, z1 = G.z1, wob = 0) => {
    g.strokeStyle = col; g.lineWidth = w * ppu; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    for (let z = z0; z <= z1; z += 0.5) {
      const px = X(fx(z) + wob * (Math.sin(z * 1.1 + w) * 0.6 + Math.sin(z * 2.7) * 0.4));
      (z === z0 ? g.moveTo : g.lineTo).call(g, px, Z(z));
    }
    g.stroke();
  };

  const bandOf = (pts, half) => {
    const Lf = [], Rt = [];
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
      const tx = bx - ax, tz = bz - az, n = Math.hypot(tx, tz) || 1;
      const w = typeof half === 'function' ? half(i / Math.max(1, pts.length - 1)) : half;
      Lf.push([x - (tz / n) * w, z + (tx / n) * w]);
      Rt.push([x + (tz / n) * w, z - (tx / n) * w]);
    });
    return [...Lf, ...Rt.reverse()];
  };

  const line = (pts, w, col) => {
    g.strokeStyle = col; g.lineWidth = w * ppu; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
  };

  const drifts = (fn, { n = 9000, inside = 0.5, outside = 0.005, threshold = 0.68 } = {}) => {
    const mask = P2.tileNoise(256, 9, rnd);
    const at = (x, y) => mask[(Math.floor((y / Hpx) * 256) & 255) * 256 + (Math.floor((x / W) * 256) & 255)];
    for (let i = 0, N = Math.round(n * dens); i < N; i++) {
      const x = rnd() * W, y = rnd() * Hpx;
      if (rnd() <= (at(x, y) > threshold ? inside : outside)) fn(x, y);
    }
  };

  drawFn?.({ g, W, H: Hpx, bounds: G, ppu, X, Z, rnd, washes, torn, band, ribbon, bandOf, line, drifts });
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = g.createPattern(paper.sheet, 'repeat');
  g.fillRect(0, 0, W, Hpx);
  g.globalCompositeOperation = 'source-over';

  // Hand-torn cotton-paper left deckle border so adjacent seasonal ground sheets overlap like a picture-book scroll!
  if (deckleLeft) {
    const edgePts = [];
    for (let z = G.z0 - 1; z <= G.z1 + 1; z += 0.35) {
      const wx = G.x0 + 8.2 + Math.sin(z * 0.14 + seed * 0.1) * 2.2 + Math.cos(z * 0.34) * 0.95 + (rnd() - 0.5) * 0.24;
      edgePts.push([X(wx), Z(z)]);
    }
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(-4, -4);
    edgePts.forEach(([px, pz]) => g.lineTo(px, pz));
    g.lineTo(-4, Hpx + 4);
    g.closePath();
    g.fillStyle = '#000';
    g.fill();

    g.globalCompositeOperation = 'source-atop';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    edgePts.forEach(([px, pz], i) => (i ? g.lineTo(px, pz) : g.moveTo(px, pz)));
    g.strokeStyle = deckleColor;
    g.lineWidth = 0.28 * ppu;
    g.stroke();
    g.strokeStyle = 'rgba(58, 38, 18, 0.22)';
    g.lineWidth = 0.06 * ppu;
    g.stroke();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mat = paperMaterial({
    map: tex,
    normalMap: paper.normalMap.clone(),
    normalScale: 0.9,
    alphaTest: deckleLeft ? 0.45 : 0,
  });
  mat.normalMap.repeat.set(gw / 5, gd / 5);
  mat.normalMap.needsUpdate = true;

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), mat);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set((G.x0 + G.x1) / 2, liftY, (G.z0 + G.z1) / 2);
  sheet.receiveShadow = true;
  return sheet;
}

export function foldPopups(H, popups, open, stagger = 0.008, immediate = false) {
  let foldIdx = 0;
  for (let i = 0; i < popups.length; i++) {
    const h = popups[i];
    if (!h) continue;
    if (h.noFoldSquash) {
      h.reset(1);
      continue;
    }
    if (immediate) h.reset(open ? 1 : 0);
    else H.fold(h, open, foldIdx++ * stagger);
  }
}

export function interpKeyframes(keys, t) {
  if (t <= keys[0].t) return keys[0];
  if (t >= keys[keys.length - 1].t) return keys[keys.length - 1];
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const dt = Math.max(1e-5, k2.t - k1.t);
  const u = Math.max(0, Math.min(1, (t - k1.t) / dt));
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;

  // Monotone-clamped cubic Hermite (Fritsch-Carlson): C1 smooth velocity across knots with ZERO stop-and-go jerk or overshoot!
  const hermite = (v0, v1, v2, v3) => {
    const sec = (v2 - v1) / dt;
    if (Math.abs(sec) < 1e-7) return v1;
    let m1 = i === 0 ? 0 : ((v1 - v0) / Math.max(1e-4, k1.t - k0.t) + sec) * 0.5;
    let m2 = i === keys.length - 2 ? 0 : (sec + (v3 - v2) / Math.max(1e-4, k3.t - k2.t)) * 0.5;
    if (m1 * sec <= 0) m1 = 0;
    if (m2 * sec <= 0) m2 = 0;
    const lim = 2.6 * Math.abs(sec);
    m1 = Math.max(-lim, Math.min(lim, m1));
    m2 = Math.max(-lim, Math.min(lim, m2));
    return h00 * v1 + h10 * dt * m1 + h01 * v2 + h11 * dt * m2;
  };
  const get = (k, f, d) => k[f] ?? d;
  return {
    tgt: [
      hermite(k0.tgt[0], k1.tgt[0], k2.tgt[0], k3.tgt[0]),
      hermite(k0.tgt[1], k1.tgt[1], k2.tgt[1], k3.tgt[1]),
      hermite(k0.tgt[2], k1.tgt[2], k2.tgt[2], k3.tgt[2]),
    ],
    dist: hermite(get(k0, 'dist', 27), get(k1, 'dist', 27), get(k2, 'dist', 27), get(k3, 'dist', 27)),
    pitchDeg: hermite(get(k0, 'pitchDeg', 13), get(k1, 'pitchDeg', 13), get(k2, 'pitchDeg', 13), get(k3, 'pitchDeg', 13)),
    azim: hermite(get(k0, 'azim', 0), get(k1, 'azim', 0), get(k2, 'azim', 0), get(k3, 'azim', 0)),
    focusBand: hermite(get(k0, 'focusBand', 0.64), get(k1, 'focusBand', 0.64), get(k2, 'focusBand', 0.64), get(k3, 'focusBand', 0.64)),
    maxBlur: hermite(get(k0, 'maxBlur', 7.5), get(k1, 'maxBlur', 7.5), get(k2, 'maxBlur', 7.5), get(k3, 'maxBlur', 7.5)),
    fov: hermite(get(k0, 'fov', 26), get(k1, 'fov', 26), get(k2, 'fov', 26), get(k3, 'fov', 26)),
  };
}

let _sharedRootShadowTex = null;
export function makeGroundShadowMesh(THREE, w = 3.2, d = 1.15, opacity = 0.88) {
  if (!_sharedRootShadowTex) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 5, 64, 64, 60);
    gr.addColorStop(0.0, 'rgba(46, 28, 10, 0.62)');
    gr.addColorStop(0.50, 'rgba(46, 28, 10, 0.28)');
    gr.addColorStop(1.0, 'rgba(46, 28, 10, 0.0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    _sharedRootShadowTex = new THREE.CanvasTexture(cv);
    _sharedRootShadowTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: _sharedRootShadowTex, transparent: true, depthWrite: false, opacity }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function make3DPaperPlane(H, { scale = 1, wingA = '#f9cf58', wingB = '#f2be40', keelCol = '#d99622', edgeCol = '#5c3618' } = {}) {
  const { THREE, paper } = H;
  const g = new THREE.Group();
  const paintWing = (col, shade) => (P) => { P.fill(col); P.felt(0.32); P.innerShade(shade, { alpha: 0.25, blurPx: 5 }); };
  for (const [sg, col] of [[1, wingA], [-1, wingB]]) {
    const pts = sg > 0 ? [[0, 0], [0.78 * scale, 0.10 * scale], [0, 1.85 * scale]] : [[0, 0], [0, 1.85 * scale], [-0.78 * scale, 0.10 * scale]];
    const m = makeCard(pts, {
      paper, thickness: 0.03, edgeWidth: 0.035, edgeColor: edgeCol,
      seed: sg > 0 ? 611 : 612, back: 'mirror', folds: [sg > 0 ? 'left' : 'right'],
      paint: paintWing(col, '#b87a14'),
    });
    const piv = new THREE.Group();
    m.rotation.x = Math.PI / 2;
    m.position.z = -0.90 * scale;
    piv.rotation.z = sg * 0.36;
    piv.add(m);
    g.add(piv);
  }
  const keel = makeCard([[0, 0], [0.30 * scale, 0.20 * scale], [0, 1.75 * scale]], {
    paper, thickness: 0.025, edgeWidth: 0.03, edgeColor: edgeCol,
    seed: 613, back: 'mirror', folds: ['left'], paint: paintWing(keelCol, '#8c580c'),
  });
  keel.rotation.y = Math.PI / 2;
  keel.rotation.x = Math.PI / 2;
  keel.position.z = -0.90 * scale;
  g.add(keel);
  return g;
}

const _imgCache = new Map();
const _imgQueue = [];
let _imgActive = 0;
const _pumpImgQueue = () => {
  while (_imgActive < 10 && _imgQueue.length) {
    const run = _imgQueue.shift();
    _imgActive++;
    run().finally(() => { _imgActive--; _pumpImgQueue(); });
  }
};

export function loadImage(url, retries = 2) {
  if (_imgCache.has(url)) return _imgCache.get(url);
  const p = new Promise((resolve, reject) => {
    const enqueue = (left) => {
      _imgQueue.push(async () => {
        try {
          const im = new Image();
          im.decoding = 'async';
          im.src = url;
          await im.decode();
          resolve(im);
        } catch (err) {
          if (left > 0) setTimeout(() => enqueue(left - 1), 60 * (retries - left + 1));
          else { _imgCache.delete(url); reject(err); }
        }
      });
      _pumpImgQueue();
    };
    enqueue(retries);
  });
  _imgCache.set(url, p);
  return p;
}
