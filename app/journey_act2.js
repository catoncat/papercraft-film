// papercraft_film / journey_act2.js
// Act 2 · 只有彼此懂的笑声 ("树叶在风里写满绿色的信 / 一个负责念出声，一个负责笑出声")
// Pixel-locked 4-pose Storybook Bench Duo + Act 1 Golden Paper Airplane Landing + Multi-Layer Z-Axis 3D Folded Paper Leaves!
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, clusterLayout, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { createHarness } from './harness.js';
import { loadImage } from './runners.js?v=21';
import { renderSunnyScore } from './sunny_music.js?v=21';
import {
  ACT2_DURATION,
  ACT2_BEATS,
  PLANE_LAND_TIME,
  getAct2BeatAt,
  evalAct2Plane,
  evalLetterLeaf,
  evalPrankLeaf,
} from './timeline_act2.js?v=22';
import { createPoemController } from './poem_modes.js?v=26';
import { mountStudioHUD } from './studio_hud.js?v=26';

const C = {
  stock: '#fff8e7',
  ground: '#d5e0ae',
  washA: '#c2d291',
  washB: '#d6e1af',
  washC: '#b3c682',
  washSun: '#f4ecc0',
  path: '#f7eed2',
  hillFar: '#66814a',
  hillMid: '#7f9957',
  hillNear: '#9ab167',
  oakDark: '#4f703b',
  oakMid: '#688a48',
  oakBright: '#88aa58',
  trunk: '#734b2c',
  leafEmerald: '#4da34d',
  leafSpring: '#74bf54',
  leafGold: '#dfbe44',
  poppy: '#e86834',
  gold: '#f4c438',
  cream: '#faf2dd',
};

const V = '?v=21';
const [benchIdle, benchRead, benchShare, benchLaugh] = await Promise.all([
  loadImage(`./assets/poses/act2_bench_1_idle.png${V}`),
  loadImage(`./assets/poses/act2_bench_2_read.png${V}`),
  loadImage(`./assets/poses/act2_bench_3_share.png${V}`),
  loadImage(`./assets/poses/act2_bench_4_laugh.png${V}`),
]);

// ---- 1. Sun-Dappled Woodland Clearing Stage ----
const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -58, x1: 58, z0: -54, z1: 38 },
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  view: { pitch: 16.5, dist: 26, fov: 26, target: [0, 2.55, 0.9] },
  light: {
    key: '#ffe8b8', ki: 3.35, keyDir: [-0.68, 0.88, 0.66],
    fill: '#f7ebd2', fi: 1.04, sky: '#fff9e6', skyG: '#a6ac7f', si: 0.54,
    leak: '#8f6226', softness: 0.27, maxPenumbra: 1.45, shadowExtent: 48, distance: 98,
  },
  lens: {
    focusBand: 0.56, ramp: 0.32, maxBlur: 9.2, aoTint: '#563a15', shadowTint: '#36230e',
    haze: '#f3ebb9', hazeStart: 34, hazeEnd: 98, hazeAmount: 0.22, greenDesat: 0.07, exposure: 0.89, contrast: 1.13,
  },
});

const rnd = P2.rng(2028);
const pathPts = [[-26, 2.8], [-14, 2.1], [-4, 1.85], [6, 1.9], [18, 2.5], [28, 3.2]];
const pathLine = P2.pathLine(pathPts);

H.printGround(({ g, X, Z, washes, torn, bandOf, line, drifts }) => {
  washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
  // Warm afternoon sunbeams filtering onto the woodland clearing around the bench
  for (const [px, pz, rx, rz] of [[0.2, 1.0, 9.2, 5.0], [-8.5, 3.2, 6.5, 3.8], [9.2, 2.6, 6.8, 4.0], [-3.0, -7.5, 8.0, 4.2]]) {
    torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 7, depth: 0.13, wobble: 0.07, n: 64 }), P2.rgba(C.washSun, 0.62), 'rgba(253,247,226,0.25)');
  }
  torn(bandOf(pathLine.pts, 1.65), C.path);
  line(pathLine.pts, 1.42, P2.rgba('#fff9ea', 0.56));
  drifts((x, y) => {
    if (rnd() < 0.74) {
      g.strokeStyle = P2.rgba('#6c8745', 0.68); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke();
    } else {
      g.fillStyle = rnd() < 0.45 ? C.gold : rnd() < 0.8 ? C.cream : C.poppy;
      g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill();
    }
  });
});

// ---- 2. Layered Woodland Ridges & Framing Oaks (leaving open central sky arch for Tagore's poem!) ----
const popups = [];
const paintHill = (col, dotCol) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.35); P.felt(0.42);
  P.layer((g) => { g.fillStyle = P2.mix(col, '#f8f0cb', 0.36); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f8f0cb', 0.36), { lip: 0.8, shadow: 0.7 });
  P.marks('dot', { color: dotCol, alpha: 0.75, size: 0.045, density: 0.5 });
  P.innerShade(P2.shade(col, -0.46), { alpha: 0.3, blurPx: 8 });
};

// Keep central hills low (`hh = 2.4..2.7` across `x = -8..+8`) so the upper sky clearing stays 100% open & bright even in close-up!
for (const [hx, hz, hw, hh, hc] of [
  [-26, -28, 24, 5.8, C.hillFar], [0, -29, 26, 2.7, C.hillFar], [26, -28, 24, 5.8, C.hillFar],
  [-19, -20, 18, 4.5, C.hillMid], [0, -21, 20, 2.3, C.hillMid], [19, -20, 18, 4.5, C.hillMid],
  [-13, -13, 13, 3.5, C.hillNear], [13, -13, 13, 3.5, C.hillNear],
]) {
  const layers = [0, 1, 2].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
    paint: paintHill(P2.shade(hc, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream),
    z: k * 0.55,
  }));
  popups.push({ h: H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz }), delay: 0 });
}

const paintOakTree = (col) => (P) => {
  const { box } = P;
  P.fill(P2.shade(col, -0.14)); P.felt(0.46);
  P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.085, 0, box.w * 0.17, box.h * 0.34); }, C.trunk, { shadow: 0.85, lip: 0.65 });
  P.layer((g) => { g.fillStyle = col; g.beginPath(); g.arc(0, box.h * 0.64, box.w * 0.43, 0, Math.PI * 2); g.fill(); }, col, { shadow: 1, lip: 1 });
  P.marks('leaf', { color: P2.mix(col, '#f8eea8', 0.44), alpha: 0.76, size: 0.11, density: 0.88, region: { ...box, y0: box.h * 0.28 } });
};

// Stately framing woodland oaks on LEFT (`x <= -6.8`) and RIGHT (`x >= +6.8`), leaving `[-5.5, +5.5]` central sky arch clear!
for (const [tx, tz, th, tc, dly] of [
  [-13.5, -5.8, 9.2, C.oakDark, 0.04], [-7.8, -7.2, 8.2, C.oakMid, 0.08], [-10.8, -11.5, 8.6, C.oakBright, 0.10],
  [  7.9, -7.0, 8.3, C.oakMid,  0.08], [13.4, -5.6, 9.4, C.oakDark, 0.04], [ 11.0, -11.2, 8.5, C.oakBright, 0.10],
  [-16.5,  1.2, 8.4, C.oakMid,  0.12], [16.5,  1.4, 8.4, C.oakMid,  0.12],
]) {
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.39, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
  popups.push({ h: H.popup(pts, paintOakTree(tc), { x: tx, z: tz, cross: true, sway: 0.28 }), delay: dly });
}

const makeFernFlowers = (sc = 1, c1 = C.gold, c2 = C.cream) => {
  const w = 3.1 * sc, h = 2.25 * sc;
  const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 7, depth: 0.2 }), rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient('#6c8a47', '#4f6832', 0.2); P.felt(0.42);
    for (const [bx, by, br, col] of [[-0.24, 0.66, 0.17, c1], [0.05, 0.75, 0.20, c2], [0.27, 0.62, 0.16, C.poppy]]) {
      P.layer((g) => {
        g.fillStyle = col;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          g.beginPath();
          g.ellipse(bx * box.w + Math.cos(a) * br * box.w * 0.4, by * box.h + Math.sin(a) * br * box.w * 0.36, br * box.w * 0.48, br * box.w * 0.36, a, 0, Math.PI * 2);
          g.fill();
        }
      }, col, { shadow: 1, lip: 1 });
    }
    P.innerShade('#293617', { alpha: 0.28, blurPx: 6 });
  };
  return [pts, paint];
};

// Midground & extreme-foreground bokeh flower/fern clusters (clear of bench `[-4.2..+4.2, 0..2.8]` and landing plane `[-5.5..-3.5, 1..2.4]`)
for (const [gx, gz, sc] of [
  [-8.6, -1.8, 0.88], [-4.4, -2.4, 0.76], [0.0, -2.8, 0.72], [4.5, -2.4, 0.76], [8.8, -1.8, 0.88],
  [-8.8,  3.8, 0.68], [8.6,  3.8, 0.68],
  [-6.8, 10.6, 0.78], [6.8, 10.8, 0.78], // extreme foreground soft-focus framing clusters!
]) {
  clusterLayout(gx, gz, { n: 2, size: 2.6, seed: Math.abs(Math.round(gx * 17 + gz * 29)) + 5 }).forEach((c, idx) => {
    const [pts, paint] = makeFernFlowers(c.scale * sc, idx % 2 ? C.gold : C.cream, idx % 2 ? C.cream : C.gold);
    popups.push({ h: H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.16, sway: 0.48 }), delay: 0.06 });
  });
}

// ---- 3. Pixel-Locked 4-Pose Storybook Bench Vignette Actor (`0.000mm` bench jitter!) ----
const BENCH_X = 0.0, BENCH_Z = 0.85, BENCH_H = 4.55;
function makeBenchShadowTex(THREE) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 64, 12, 128, 64, 118);
  gr.addColorStop(0.0, 'rgba(52, 32, 14, 0.40)');
  gr.addColorStop(0.65, 'rgba(52, 32, 14, 0.18)');
  gr.addColorStop(1.0, 'rgba(52, 32, 14, 0.0)');
  g.save(); g.scale(1, 0.48); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = H.THREE.SRGBColorSpace;
  return tex;
}

const benchRoot = new H.THREE.Group();
const benchCardPivot = new H.THREE.Group();
benchRoot.add(benchCardPivot);

const benchShadow = new H.THREE.Mesh(
  new H.THREE.PlaneGeometry(6.3, 1.45),
  new H.THREE.MeshBasicMaterial({ map: makeBenchShadowTex(H.THREE), transparent: true, depthWrite: false, opacity: 0.92 })
);
benchShadow.rotation.x = -Math.PI / 2;
benchShadow.position.set(0, 0.025, 0.05);
benchRoot.add(benchShadow);

const benchPoseImgs = { idle: benchIdle, read: benchRead, share: benchShare, laugh: benchLaugh };
const benchMeshes = {};
let pIdx = 0;
for (const [k, img] of Object.entries(benchPoseImgs)) {
  const m = imageCard(img, {
    height: BENCH_H,
    paper: H.paper,
    thickness: 0.085,
    rim: 0,
    contact: 0.14,
    tooth: 0.34,
    back: 'kraft',
    maxPx: 1280,
    seed: 510 + pIdx++,
  });
  m.visible = k === 'idle';
  benchCardPivot.add(m);
  benchMeshes[k] = m;
}
const benchPopup = H.popup(null, null, { node: benchRoot, height: BENCH_H, x: BENCH_X, z: BENCH_Z, yaw: 0, sway: 0 });

let curBenchPose = 'idle';
let lastSwitchTime = -99;
const updateBenchVignette = (t) => {
  const beat = getAct2BeatAt(t);
  const nextPose = beat.pose;
  if (nextPose !== curBenchPose) {
    curBenchPose = nextPose;
    lastSwitchTime = t;
    for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === curBenchPose;
  }
  // Subtle tactile stop-motion card breath on pose switch (anchored strictly at y = 0 so bench legs NEVER lift or slide!)
  const dtSw = Math.max(0, t - lastSwitchTime);
  const pulse = dtSw < 0.14 ? Math.sin((dtSw / 0.14) * Math.PI) : 0;
  benchCardPivot.scale.set(1 + pulse * 0.008, 1 + pulse * 0.010, 1);
  benchCardPivot.rotation.z = Math.sin(t * 1.35) * 0.0025;
  return { pose: curBenchPose, beat, x: BENCH_X, y: 0, z: BENCH_Z };
};

// ---- 4. 3D V-Folded Golden Paper Airplane + Hero 3D Folded Paper Leaves + Multi-Plane Z-Leaves & Birds ----
const wingPaint = (col, shadeCol) => (P) => { P.fill(col); P.felt(0.32); P.innerShade(shadeCol, { alpha: 0.25, blurPx: 5 }); };
const planeGroup = new H.THREE.Group();
for (const [sg, col] of [[1, '#f9cf58'], [-1, '#f2be40']]) {
  const pts = sg > 0 ? [[0, 0], [0.78, 0.10], [0, 1.85]] : [[0, 0], [0, 1.85], [-0.78, 0.10]];
  const m = makeCard(pts, { paper: H.paper, thickness: 0.03, edgeWidth: 0.035, edgeColor: '#5c3618', seed: sg > 0 ? 621 : 622, back: 'mirror', folds: [sg > 0 ? 'left' : 'right'], paint: wingPaint(col, '#b87a14') });
  const piv = new H.THREE.Group(); m.rotation.x = Math.PI / 2; m.position.z = -0.90; piv.rotation.z = sg * 0.36; piv.add(m);
  planeGroup.add(piv);
}
const keelMesh = makeCard([[0, 0], [0.30, 0.20], [0, 1.75]], { paper: H.paper, thickness: 0.025, edgeWidth: 0.03, edgeColor: '#5c3618', seed: 623, back: 'mirror', folds: ['left'], paint: wingPaint('#d99622', '#8c580c') });
keelMesh.rotation.y = Math.PI / 2; keelMesh.rotation.x = Math.PI / 2; keelMesh.position.z = -0.90;
planeGroup.add(keelMesh);
H.scene.add(planeGroup);

function make3DPaperLeaf(scale = 1.0, colA = C.leafEmerald, colB = C.leafSpring, seed = 701) {
  const g = new H.THREE.Group();
  for (const [sg, col] of [[1, colA], [-1, colB]]) {
    const pts = sg > 0
      ? [[0, 0], [0.24 * scale, 0.22 * scale], [0.30 * scale, 0.56 * scale], [0.16 * scale, 0.88 * scale], [0, 1.05 * scale]]
      : [[0, 0], [0, 1.05 * scale], [-0.16 * scale, 0.88 * scale], [-0.30 * scale, 0.56 * scale], [-0.24 * scale, 0.22 * scale]];
    const m = makeCard(pts, {
      paper: H.paper, thickness: 0.022, edgeWidth: 0.024, edgeColor: '#2d4d22',
      seed: seed + (sg > 0 ? 1 : 2), back: 'mirror', folds: [sg > 0 ? 'left' : 'right'],
      paint: (P) => { P.fill(col); P.felt(0.30); },
    });
    const piv = new H.THREE.Group();
    m.rotation.x = Math.PI / 2; m.position.z = -0.52 * scale;
    piv.rotation.z = sg * 0.26;
    piv.add(m);
    g.add(piv);
  }
  return g;
}

const letterLeafGroup = make3DPaperLeaf(0.88, '#4ba64c', '#63be56', 710);
const prankLeafGroup = make3DPaperLeaf(0.86, '#52ad4d', '#6cc858', 720);
H.scene.add(letterLeafGroup, prankLeafGroup);

// Multi-Plane Z-Axis 3D Leaves (airy mid-air drift from canopy `y = 8.4` down to `y = 1.6`, NEVER sliding along the floor!)
const zLeaves = [
  // Close foreground bokeh leaves (`z = +9.8..+12.8`) — drift past upper/side frame edges for stereoscopic Z-parallax!
  { g: make3DPaperLeaf(0.82, C.leafSpring, C.leafGold, 731), x0: -6.4, z0: 11.8, vx: 0.42, vz: -0.22, period: 5.6, ph: 0.4 },
  { g: make3DPaperLeaf(0.78, C.leafEmerald, C.leafSpring, 733), x0: 6.2, z0: 11.2, vx: -0.38, vz: -0.20, period: 6.0, ph: 2.3 },
  { g: make3DPaperLeaf(0.76, C.leafGold, C.leafSpring, 735), x0: -7.2, z0: 10.2, vx: 0.35, vz: 0.18, period: 5.8, ph: 4.1 },
  // Flanking mid-ground leaves (outside `x in [-3.8, +3.8]` so faces stay 100% clear!)
  { g: make3DPaperLeaf(0.68, C.leafEmerald, C.leafSpring, 741), x0: -6.8, z0: 2.4, vx: 0.24, vz: -0.28, period: 6.2, ph: 1.1 },
  { g: make3DPaperLeaf(0.66, C.leafGold, C.leafSpring, 743), x0:  6.6, z0: 2.2, vx: -0.22, vz: -0.25, period: 6.4, ph: 3.2 },
  { g: make3DPaperLeaf(0.64, C.leafSpring, C.leafEmerald, 745), x0: -5.4, z0: -2.4, vx: 0.28, vz: -0.24, period: 6.0, ph: 4.8 },
  { g: make3DPaperLeaf(0.66, C.leafEmerald, C.leafGold, 747), x0:  5.5, z0: -2.6, vx: -0.26, vz: -0.24, period: 6.2, ph: 0.7 },
  // Deep woodland breeze leaves (`z = -6.5..-11.5`)
  { g: make3DPaperLeaf(0.60, C.leafSpring, C.leafGold, 751), x0: -3.6, z0: -6.8, vx: 0.36, vz: -0.35, period: 6.5, ph: 1.9 },
  { g: make3DPaperLeaf(0.58, C.leafGold, C.leafSpring, 753), x0:  3.8, z0: -7.4, vx: -0.34, vz: -0.32, period: 6.5, ph: 3.8 },
];
for (const lf of zLeaves) H.scene.add(lf.g);

// White origami birds gliding into `-Z` distant woodland
const zBirds = [];
for (let i = 0; i < 4; i++) {
  const bg = new H.THREE.Group();
  const wings = [-1, 1].map((sg) => {
    const wPts = sg > 0 ? [[0, 0], [0.58, 0.13], [0, 0.52]] : [[0, 0], [0, 0.52], [-0.58, 0.13]];
    const wm = makeCard(wPts, { paper: H.paper, thickness: 0.024, edgeWidth: 0.024, seed: 840 + i * 2 + (sg > 0 ? 1 : 0), back: 'mirror', folds: [], paint: (P) => { P.fill(i % 2 ? '#fffdf7' : '#f7efe0'); P.felt(0.28); } });
    wm.rotation.x = Math.PI / 2; wm.position.z = -0.26;
    const wp = new H.THREE.Group(); wp.add(wm); bg.add(wp);
    return wp;
  });
  H.scene.add(bg);
  zBirds.push({ group: bg, wings, tStart: 3.1 + i * 0.36, ox: -6.2 + i * 1.4, oy: 4.8 + (i % 2) * 0.4, phase: i * 1.4 });
}

const poemCtrl = createPoemController(H.THREE, H.scene, {
  line1: '树叶在风里写满绿色的信',
  line2: '一个负责念出声，一个负责笑出声',
  skyTop: '2.8%',
  skyLeft: '34.2%',
  skyWindow: [2.75, 3.65, 8.85, 9.65],
  groundWindow: [2.30, 3.10, 8.60, 9.55],
  groundPos: [0.0, 0.045, 5.1],
});

const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 92, wind: [0.65, 0.20] });
life.fallers({ count: 26, cut: 'leaf', colors: ['#7ea84c', '#9ec460', '#e6c44c'], size: [0.14, 0.22], fall: [0.42, 0.72], sway: 0.68 });
life.motes({ count: 44, colors: ['#fff7c8', '#ffe696'], size: [0.032, 0.056], speed: [0.16, 0.32], height: [0.4, 3.4], rise: 0.06, glow: 1.15 });

const openInitial = () => {
  H.fold(benchPopup, true, 0);
  for (const p of popups) H.fold(p.h, true, p.delay);
};
H.cue(0.02, openInitial);

let curPlaneXYZ = [-9.4, 5.50, 11.4];
let curBenchState = { pose: 'idle', beat: ACT2_BEATS[0], x: BENCH_X, y: 0, z: BENCH_Z };

H.onRestart(() => {
  life.reset(H.target);
  curBenchPose = 'idle';
  lastSwitchTime = -99;
  for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === 'idle';
});

H.onStep((t, dt) => {
  life.update(dt, H.target);
  curBenchState = updateBenchVignette(t);

  // 1. Golden 3D paper airplane arriving from Act 1 & resting beside the bench
  const pl = evalAct2Plane(t);
  curPlaneXYZ = pl.pos;
  planeGroup.position.set(...pl.pos);
  planeGroup.rotation.order = 'YXZ';
  if (pl.landed) {
    planeGroup.rotation.set(0.04, 0.92, -0.08);
  } else {
    const pl2 = evalAct2Plane(Math.min(PLANE_LAND_TIME, t + 0.05));
    const vx = pl2.pos[0] - pl.pos[0], vy = pl2.pos[1] - pl.pos[1], vz = pl2.pos[2] - pl.pos[2];
    const yaw = Math.atan2(vx, vz);
    const pitch = -Math.atan2(vy, Math.max(1e-4, Math.hypot(vx, vz)));
    const bank = 0.28 * Math.sin((t / PLANE_LAND_TIME) * Math.PI);
    planeGroup.rotation.set(pitch, yaw, bank);
  }

  // 2. Hero Leaf 1 ("The Green Letter" -> Sister's hands at `t = 2.85s`)
  const ll = evalLetterLeaf(t);
  letterLeafGroup.visible = !!ll;
  if (ll) {
    letterLeafGroup.position.set(...ll.pos);
    letterLeafGroup.rotation.set(0.22, ll.yaw, ll.roll);
  }

  // 3. Hero Leaf 2 ("The Prank Leaf" -> Brother's hair at `t = 6.45s`)
  const plf = evalPrankLeaf(t);
  prankLeafGroup.visible = !!plf;
  if (plf) {
    prankLeafGroup.position.set(...plf.pos);
    prankLeafGroup.rotation.set(0.18, plf.yaw, plf.roll);
  }

  // 4. Multi-plane ambient 3D leaves (airy fall from canopy y=8.6 -> y=1.7, hidden cleanly near wrap!)
  for (const lf of zLeaves) {
    const u = ((t + lf.ph) % lf.period) / lf.period;
    const cyc = u * lf.period;
    const x = lf.x0 + lf.vx * cyc + Math.sin(t * 1.9 + lf.ph) * 0.55;
    const y = 8.6 - u * 6.9;
    const z = lf.z0 + lf.vz * cyc;
    lf.g.visible = u > 0.03 && u < 0.96;
    lf.g.position.set(x, y, z);
    lf.g.rotation.set(0.32 * Math.sin(t * 2.4 + lf.ph), t * 1.1 + lf.ph, 0.38 * Math.cos(t * 2.1 + lf.ph));
  }

  // 5. Z-axis origami birds
  for (const b of zBirds) {
    const bt = t - b.tStart;
    if (bt < 0 || bt > 6.4) { b.group.visible = false; continue; }
    b.group.visible = true;
    const u = bt / 6.4;
    const bx = b.ox + u * 18.0, bz = 10.5 - u * 34.0, by = b.oy + u * 3.2 + Math.sin(u * Math.PI) * 0.6;
    const flap = Math.sin(t * 14.0 + b.phase) * 0.55;
    b.wings[0].rotation.z = -flap - 0.15; b.wings[1].rotation.z = flap + 0.15;
    b.group.position.set(bx, by, bz);
    b.group.rotation.order = 'YXZ';
    b.group.rotation.set(-0.08, Math.atan2(18.0, -34.0), -0.14);
  }
});

// ---- 5. One-Take Smooth C2 Camera Push-In & Gentle Poetic Lift (`CUTS = []`, `ACT2_DURATION = 9.8s`) ----
const CUTS = [];
const CAM_KNOTS = [
  { tgt: [-0.65, 2.45, 1.15], dist: 28.2, pitchDeg: 16.6, azim: -0.055, focusBand: 0.52, maxBlur: 9.2 },
  { tgt: [-0.65, 2.45, 1.15], dist: 28.2, pitchDeg: 16.6, azim: -0.055, focusBand: 0.52, maxBlur: 9.2 }, // t = 0.00s: wide woodland & landing plane
  { tgt: [ 0.12, 2.48, 0.90], dist: 22.4, pitchDeg: 15.4, azim:  0.010, focusBand: 0.56, maxBlur: 8.6 }, // t = 3.27s: Sister reading leaf letter
  { tgt: [-0.04, 2.55, 0.85], dist: 19.8, pitchDeg: 14.8, azim:  0.032, focusBand: 0.58, maxBlur: 8.4 }, // t = 6.53s: intimate close two-shot as Brother laughs!
  { tgt: [ 0.00, 2.82, 0.85], dist: 22.0, pitchDeg: 15.4, azim:  0.015, focusBand: 0.60, maxBlur: 8.2 }, // t = 9.80s: gentle poetic rise into sunlit breeze
  { tgt: [ 0.00, 2.82, 0.85], dist: 22.0, pitchDeg: 15.4, azim:  0.015, focusBand: 0.60, maxBlur: 8.2 },
];
const cr1 = (p0, p1, p2, p3, f) => {
  const f2 = f * f, f3 = f2 * f;
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3);
};

const evalShotCam = (t) => {
  const segs = CAM_KNOTS.length - 3;
  const scaled = Math.max(0, Math.min(segs - 1e-6, (t / ACT2_DURATION) * segs));
  const idx = Math.floor(scaled), f = scaled - idx;
  const k0 = CAM_KNOTS[idx], k1 = CAM_KNOTS[idx + 1], k2 = CAM_KNOTS[idx + 2], k3 = CAM_KNOTS[idx + 3];
  const tgt = [
    cr1(k0.tgt[0], k1.tgt[0], k2.tgt[0], k3.tgt[0], f),
    cr1(k0.tgt[1], k1.tgt[1], k2.tgt[1], k3.tgt[1], f),
    cr1(k0.tgt[2], k1.tgt[2], k2.tgt[2], k3.tgt[2], f),
  ];
  const dist = cr1(k0.dist, k1.dist, k2.dist, k3.dist, f);
  const pitchDeg = cr1(k0.pitchDeg, k1.pitchDeg, k2.pitchDeg, k3.pitchDeg, f);
  const azim = cr1(k0.azim, k1.azim, k2.azim, k3.azim, f);
  const focusBand = cr1(k0.focusBand, k1.focusBand, k2.focusBand, k3.focusBand, f);
  const maxBlur = cr1(k0.maxBlur, k1.maxBlur, k2.maxBlur, k3.maxBlur, f);
  return {
    tgt, yaw: azim, dist, pitchDeg, focusBand, focusZ: BENCH_Z, maxBlur,
    pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.14 }),
  };
};

const cont = checkContinuity(evalShotCam, { duration: ACT2_DURATION, fps: 30, cuts: CUTS });
if (!cont.ok) console.warn('Act 2 camera continuity issues:', cont.issues);

let freeCamOverride = null;
window.__act2Debug = {
  getBenchState: () => ({
    ...curBenchState,
    worldPos: [benchPopup.group.position.x, benchPopup.group.position.y, benchPopup.group.position.z],
    pivotPos: [benchCardPivot.position.x, benchCardPivot.position.y, benchCardPivot.position.z],
  }),
  getPlaneXYZ: () => curPlaneXYZ,
  getHeroLeaves: (t) => ({ letter: evalLetterLeaf(t), prank: evalPrankLeaf(t) }),
  cameraContinuity: cont,
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
};

H.setCameraController((t, dt, ctx) => {
  const c = freeCamOverride || evalShotCam(t);
  ctx.target.set(...c.tgt);
  ctx.camera.position.set(...c.pos);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(c.tgt[0], c.tgt[1], c.focusZ ?? BENCH_Z);
  ctx.post.o.focusBand = c.focusBand;
  ctx.post.o.maxBlur = c.maxBlur;
  ctx.fitShadow(ctx.lights, ctx.target);
  poemCtrl.update(t, c.tgt[0]);
});

H.setMusicRenderer((sec, sr, from) => renderSunnyScore(sec, sr, from));
H.start();

window.__studio = mountStudioHUD({
  actNumber: 2,
  beats: ACT2_BEATS,
  duration: ACT2_DURATION,
  getBeat: getAct2BeatAt,
  poemCtrl,
  evalShotCam,
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
  getActorsTelemetry: () => ({
    pose: curBenchState.pose,
    sisDesc: curBenchState.beat.sisDesc,
    broDesc: curBenchState.beat.broDesc,
    plane: curPlaneXYZ.map((v) => +v.toFixed(2)),
  }),
  formatTelemetry: (tel, pMode) => [
    `姐: ${tel.sisDesc} [bench:${tel.pose}]`,
    `弟: ${tel.broDesc} [bench:${tel.pose}]`,
    `信物飞机: (${tel.plane.join(', ')}) | 诗句: ${pMode}`,
  ],
});
