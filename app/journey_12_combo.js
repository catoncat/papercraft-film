// papercraft_film / journey_12_combo.js
// Continuous Act 1 -> Act 2 Film Supporting BOTH Transition Paradigms for Live Side-by-Side Comparison:
//   - `?act=12_book`    (方案一 · 立体书折页合拢 -> 手作棉纸翻页 -> 折纸弹起展开, 21.60s)
//   - `?act=12_onetake` (方案二 · 同地图极近景柔焦大树擦镜 · 一镜到底横移入林, 21.40s, CUTS = [])
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, clusterLayout, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { bridge } from './examples/built-ground.js';
import { createHarness } from './harness.js';
import { loadImage, createPuppetActor } from './runners.js?v=24';
import { renderSunnyScore } from './sunny_music.js?v=24';
import { ACT1_BEATS, buildValidatedSchedules, evalPlaneSmooth } from './timeline_act1.js?v=24';
import {
  ACT2_DURATION,
  ACT2_BEATS,
  PLANE_LAND_TIME,
  getAct2BeatAt,
  evalAct2Plane,
  evalLetterLeaf,
  evalPrankLeaf,
} from './timeline_act2.js?v=24';
import { createDualPoemController } from './poem_modes.js?v=27';
import { mountStudioHUD } from './studio_hud.js?v=27';

const MODE_KEY = new URLSearchParams(location.search).get('act') === '12_onetake' ? '12_onetake' : '12_book';
const IS_BOOK = MODE_KEY === '12_book';

const ACT2_START = IS_BOOK ? 11.80 : 11.60;
const TOTAL_DURATION = +(ACT2_START + ACT2_DURATION).toFixed(2); // 21.60s (book) or 21.40s (onetake)
const BENCH_X = 48.0, BENCH_Z = 0.85, BENCH_H = 4.55;
const BRIDGE = { x: 8.5, z: 0.4, yaw: Math.PI / 2 };

const C = {
  stock: '#fff8e8',
  ground: '#dbe2b5',
  washA: '#cad798',
  washB: '#dce4b4',
  washC: '#bed089',
  washSun: '#f3ebb9',
  path: '#f8efd3',
  river: '#4fa89f',
  riverDeep: '#2f7e76',
  foam: '#faf2dd',
  hillFar: '#6b824e',
  hillMid: '#849b5b',
  hillNear: '#a2b66b',
  treeA: '#58783f',
  treeB: '#708d4b',
  treeC: '#88a457',
  trunk: '#764c2d',
  leafEmerald: '#4da34d',
  leafSpring: '#74bf54',
  leafGold: '#dfbe44',
  poppy: '#e86834',
  gold: '#f4c438',
  cream: '#faf2dd',
  skyBlue: '#78abc2',
  wood: '#b37740',
};

const V = '?v=24';
const [
  sisStand, sisPass, sisStroll, sisRun, sisWait,
  broCoolAim, broCoolFlick, broCoolPass, broCoolStroll, broSwingRun, broSwingPass,
  benchIdle, benchRead, benchShare, benchLaugh,
] = await Promise.all([
  loadImage(`./assets/poses/sis_quiet_stand.png${V}`),
  loadImage(`./assets/poses/sis_quiet_pass.png${V}`),
  loadImage(`./assets/poses/sis_quiet_stroll.png${V}`),
  loadImage(`./assets/poses/sis_quiet_run.png${V}`),
  loadImage(`./assets/poses/sis_quiet_wait.png${V}`),
  loadImage(`./assets/poses/bro_cool_aim.png${V}`),
  loadImage(`./assets/poses/bro_cool_flick.png${V}`),
  loadImage(`./assets/poses/bro_cool_pass.png${V}`),
  loadImage(`./assets/poses/bro_cool_stroll.png${V}`),
  loadImage(`./assets/poses/bro_swing_run.png${V}`),
  loadImage(`./assets/poses/bro_swing_pass.png${V}`),
  loadImage(`./assets/poses/act2_bench_1_idle.png${V}`),
  loadImage(`./assets/poses/act2_bench_2_read.png${V}`),
  loadImage(`./assets/poses/act2_bench_3_share.png${V}`),
  loadImage(`./assets/poses/act2_bench_4_laugh.png${V}`),
]);

// ---- 1. Unified 2-Zone Stage (Zone 1 Meadow & Bridge at x=-34..+26; Zone 2 Woodland Clearing at x=+34..+66) ----
const streamX = (z) => 8.5 - (z - 0.4) * 0.36 + Math.sin(z * 0.16 + 0.5) * 1.1;
const streamDist = (x, z) => Math.abs(x - streamX(z)) * 0.92;
const ACT1_TRAIL = [
  [-16.5,  3.5], [-10.5,  2.8], [ -4.5,  1.8], [  2.0,  0.6],
  [  8.5,  0.4], [ 14.5,  0.3], [ 21.5, -1.6], [ 30.8, -4.0],
];
const FULL_PATH_PTS = [
  [-16.5,  3.5], [-10.5,  2.8], [ -4.5,  1.8], [  2.0,  0.6],
  [  8.5,  0.4], [ 14.5,  0.3], [ 21.5, -1.4], [ 31.0,  0.6],
  [ 40.0,  1.85],[ 48.0,  1.85],[ 58.0,  2.4], [ 68.0,  3.1],
];
const fullPathLine = P2.pathLine(FULL_PATH_PTS);

const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -56, x1: 96, z0: -58, z1: 42 },
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  view: { pitch: 18.0, dist: 34, fov: 26, target: [0, 3.0, 1.5] },
  light: {
    key: '#ffe7b8', ki: 3.35, keyDir: [-0.70, 0.87, 0.67],
    fill: '#f8ebd4', fi: 1.03, sky: '#fff9e6', skyG: '#adb083', si: 0.53,
    leak: '#906227', softness: 0.26, maxPenumbra: 1.42, shadowExtent: 64, distance: 115,
  },
  lens: {
    focusBand: 0.60, ramp: 0.32, maxBlur: 8.8, aoTint: '#5b3d16', shadowTint: '#39250f',
    haze: '#f4ebb8', hazeStart: 36, hazeEnd: 108, hazeAmount: 0.22, greenDesat: 0.08, exposure: 0.89, contrast: 1.13,
  },
});

const rnd = P2.rng(2026);
H.printGround(({ g, ppu, X, Z, washes, torn, bandOf, line, drifts }) => {
  washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
  for (const [px, pz, rx, rz] of [
    [-14, -4, 9, 5], [-2, 6, 8.5, 4.5], [16, -7, 9.5, 5], [22, -2, 8.5, 4.5],
    [BENCH_X + 0.2, 1.0, 9.5, 5.2], [BENCH_X - 8.5, 3.2, 6.8, 3.8], [BENCH_X + 9.2, 2.6, 6.8, 4.0],
  ]) {
    torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 6, depth: 0.14, wobble: 0.08, n: 64 }), P2.rgba(C.washSun, 0.58), 'rgba(252,246,226,0.23)');
  }
  const streamPts = [];
  for (let z = -54; z <= 36; z += 1.4) streamPts.push([streamX(z), z]);
  torn(bandOf(streamPts, 2.55), '#f5ebd0');
  torn(bandOf(streamPts, 2.05), C.river, 'rgba(252,244,225,0.35)');
  line(streamPts, 2.1, P2.rgba(C.riverDeep, 0.46));
  for (let k = 0; k < 210; k++) {
    const sz = -50 + rnd() * 82, sx = streamX(sz) + (rnd() - 0.5) * 2.8, l = (0.5 + rnd() * 0.85) * ppu;
    g.strokeStyle = k % 3 ? P2.rgba(C.foam, 0.82) : P2.rgba(C.riverDeep, 0.62);
    g.lineWidth = 0.09 * ppu;
    g.beginPath(); g.moveTo(X(sx) - l * 0.3, Z(sz) - l * 0.4); g.lineTo(X(sx) + l * 0.3, Z(sz) + l * 0.4); g.stroke();
  }
  torn(bandOf(fullPathLine.pts, 1.68), C.path);
  line(fullPathLine.pts, 1.46, P2.rgba('#fff9ea', 0.58));
  drifts((x, y) => {
    if (rnd() < 0.73) {
      g.strokeStyle = P2.rgba('#728a49', 0.68); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke();
    } else {
      g.fillStyle = rnd() < 0.45 ? C.gold : rnd() < 0.78 ? C.cream : C.poppy;
      g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill();
    }
  });
});

// ---- 2. Shared Paint Helpers & Zone 1 Pop-Ups (Meadow & Bridge) ----
const paintHill = (col, dotCol) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.35); P.felt(0.42);
  P.layer((g) => { g.fillStyle = P2.mix(col, '#f8f0cb', 0.38); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f8f0cb', 0.38), { lip: 0.8, shadow: 0.7 });
  P.marks('dot', { color: dotCol, alpha: 0.78, size: 0.045, density: 0.5 });
  P.innerShade(P2.shade(col, -0.46), { alpha: 0.3, blurPx: 8 });
};
const paintTree = (col) => (P) => {
  const { box } = P;
  P.fill(P2.shade(col, -0.14)); P.felt(0.45);
  P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.08, 0, box.w * 0.16, box.h * 0.34); }, C.trunk, { shadow: 0.8, lip: 0.6 });
  P.layer((g) => { g.fillStyle = col; g.beginPath(); g.arc(0, box.h * 0.63, box.w * 0.42, 0, Math.PI * 2); g.fill(); }, col, { shadow: 1, lip: 1 });
  P.marks('leaf', { color: P2.mix(col, '#f7eca8', 0.42), alpha: 0.74, size: 0.11, density: 0.85, region: { ...box, y0: box.h * 0.28 } });
};
const makeFlowers = (sc = 1, c1 = C.gold, c2 = C.poppy) => {
  const w = 3.1 * sc, h = 2.3 * sc;
  const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 7, depth: 0.2 }), rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient('#6c8849', '#516934', 0.2); P.felt(0.42);
    for (const [bx, by, br, col] of [[-0.25, 0.66, 0.18, c1], [0.04, 0.76, 0.21, c2], [0.28, 0.62, 0.17, C.cream]]) {
      P.layer((g) => {
        g.fillStyle = col;
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.ellipse(bx * box.w + Math.cos(a) * br * box.w * 0.4, by * box.h + Math.sin(a) * br * box.w * 0.36, br * box.w * 0.5, br * box.w * 0.38, a, 0, Math.PI * 2); g.fill(); }
      }, col, { shadow: 1, lip: 1 });
    }
    P.innerShade('#2a3618', { alpha: 0.3, blurPx: 6 });
  };
  return [pts, paint];
};

const z1InitialPopups = [];
const z1Dominoes = [];
const z1AllHandles = [];
const regZ1Domino = (h, x) => { z1Dominoes.push({ handle: h, x, triggered: false }); z1AllHandles.push(h); return h; };

const bridgeNode = bridge({
  span: 11.6, width: 3.9, rampAngle: 18, crownAngle: 5, railH: 0.56,
  lean: 16, arch: 0.68, style: 'wood', colors: { wood: C.wood }, paper: H.paper, seed: 66,
  print: H.cardOpts(BRIDGE.x, BRIDGE.z),
});
const bridgePopup = H.popup(null, null, { node: bridgeNode, height: 2.3, x: BRIDGE.x, z: BRIDGE.z, yaw: BRIDGE.yaw, self: true });
H.walk.add(bridgeNode);
z1AllHandles.push(bridgePopup);

for (const [hx, hz, hw, hh, hc] of [
  [-34, -30, 26, 6.2, C.hillFar], [-9, -32, 28, 5.0, C.hillFar], [17, -31, 26, 6.0, C.hillFar],
  [-24, -21, 20, 4.8, C.hillMid], [2, -22, 21, 4.2, C.hillMid], [24, -21, 19, 4.9, C.hillMid],
  [-13, -15, 15, 3.8, C.hillNear], [18, -15, 15, 4.0, C.hillNear],
]) {
  const layers = [0, 1, 2].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
    paint: paintHill(P2.shade(hc, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream),
    z: k * 0.55,
  }));
  const h = H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz });
  z1InitialPopups.push(h); z1AllHandles.push(h);
}

for (const [tx, tz, th, tc] of [
  [-23, -5.5, 7.8, C.treeA], [-16.5, -8.0, 8.0, C.treeB], [-9.5, -7.5, 6.8, C.treeC],
  [-3.0, -9.2, 6.6, C.treeA], [2.5, -8.5, 6.4, C.treeB], [15.8, -8.2, 8.2, C.treeA],
  [21.5, -10.5, 8.6, C.treeC], [26.5, -11.5, 8.8, C.treeB], [17.0, -14.0, 8.6, C.treeB],
]) {
  if (streamDist(tx, tz) < 3.4) continue;
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.38, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
  regZ1Domino(H.popup(pts, paintTree(tc), { x: tx, z: tz, cross: true, sway: 0.3 }), tx);
}

const pinwheelHeads = [];
for (const [px, pz, pcol] of [[-14.5, 0.2, C.skyBlue], [-5.8, -1.6, C.poppy], [1.2, -2.5, C.gold], [13.8, -5.0, C.poppy]]) {
  const postP = regZ1Domino(H.popup(P2.shape.roundedRect(0.26, 3.4, 0.06), (P) => { P.fill(C.wood); P.felt(0.4); }, { x: px, z: pz }), px);
  const wPts = P2.shape.radial(rnd, { cx: 0, cy: 0, rx: 0.98, ry: 0.98, lobes: 4, depth: 0.38, n: 72 });
  const wCard = makeCard(wPts, { paper: H.paper, seed: 51, paint: (P) => { P.fill(pcol); P.marks('stripe', { color: C.cream, alpha: 0.68, size: 0.16 }); }, folds: [] });
  wCard.position.set(0, 3.25, 0.12);
  postP.pivot.add(wCard);
  pinwheelHeads.push(wCard);
}

for (let gx = -22; gx <= 23; gx += 5.4) {
  for (const gz of [-5.5, -2.8, 6.8]) {
    const jx = gx + (rnd() - 0.5) * 1.6, jz = gz + (rnd() - 0.5) * 0.8;
    if (Math.hypot(jx - 1.2, jz - 5.8) < 5.6) continue;
    if (streamDist(jx, jz) < 3.1 || fullPathLine.dist(jx, jz) < 2.5 || (Math.abs(jx - BRIDGE.x) < 6.2 && Math.abs(jz - BRIDGE.z) < 3.2)) continue;
    const sc = jz > 3.5 ? 0.55 : 0.88;
    clusterLayout(jx, jz, { n: 2, size: 2.8, seed: Math.abs(Math.round(jx * 17 + jz * 31)) + 1 }).forEach((c, idx) => {
      if (streamDist(c.x, c.z) < 2.8 || fullPathLine.dist(c.x, c.z) < 2.4) return;
      const [pts, paint] = makeFlowers(c.scale * sc, idx % 2 ? C.gold : C.poppy, idx % 2 ? C.cream : C.gold);
      regZ1Domino(H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.16, sway: 0.52 }), c.x);
    });
  }
}

// ---- 3. Mode 2 Exclusive: Lush Foreground Bokeh Woodland Curtain (`wipeTrees` at x=25..31, z=+16.2) ----
// Sightline math: at t=10.95s (`tgtX=27.5, dist=29, pitch=16°`), camera ray at z=16.2 passes right through y=7.2m!
if (!IS_BOOK) {
  for (const [wx, wz, wh, wc] of [[24.8, 16.0, 12.6, C.treeA], [28.2, 16.5, 13.0, C.treeB], [31.4, 15.8, 12.2, C.treeC], [27.5, -5.5, 9.2, C.treeA], [32.2, -7.2, 8.8, C.treeB]]) {
    const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: wh * 0.62, rx: wh * 0.42, ry: wh * 0.41, lobes: 8, depth: 0.13, stalk: { w: wh * 0.15, base: 0 } }), rnd);
    const h = H.popup(pts, paintTree(wc), { x: wx, z: wz, cross: wz < 5, sway: 0.22 });
    z1InitialPopups.push(h);
  }
}

// ---- 4. Zone 2 Pop-Ups (Woodland Clearing & Pixel-Locked 4-Pose Bench Duo at BENCH_X = 48.0) ----
const z2Popups = [];
for (const [dx, hz, hw, hh, hc] of [
  [-24, -28, 22, 5.8, C.hillFar], [0, -29, 26, 2.7, C.hillFar], [25, -28, 24, 5.8, C.hillFar],
  [-18, -20, 17, 4.5, C.hillMid], [0, -21, 20, 2.3, C.hillMid], [19, -20, 18, 4.5, C.hillMid],
  [-13, -13, 13, 3.5, C.hillNear], [13, -13, 13, 3.5, C.hillNear],
]) {
  const hx = BENCH_X + dx;
  const layers = [0, 1, 2].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
    paint: paintHill(P2.shade(hc, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream),
    z: k * 0.55,
  }));
  z2Popups.push({ h: H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz }), delay: 0.02 });
}

for (const [dx, tz, th, tc, dly] of [
  [-13.5, -5.8, 9.2, C.treeA, 0.05], [-7.8, -7.2, 8.2, C.treeB, 0.09], [-10.8, -11.5, 8.6, C.treeC, 0.12],
  [  7.9, -7.0, 8.3, C.treeB, 0.09], [13.4, -5.6, 9.4, C.treeA, 0.05], [ 11.0, -11.2, 8.5, C.treeC, 0.12],
  [-15.5,  1.2, 8.4, C.treeB, 0.14], [16.2,  1.4, 8.4, C.treeB, 0.14],
]) {
  const tx = BENCH_X + dx;
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.39, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
  z2Popups.push({ h: H.popup(pts, paintTree(tc), { x: tx, z: tz, cross: true, sway: 0.28 }), delay: dly });
}

for (const [dx, gz, sc] of [
  [-8.6, -1.8, 0.88], [-4.4, -2.4, 0.76], [0.0, -2.8, 0.72], [4.5, -2.4, 0.76], [8.8, -1.8, 0.88],
  [-8.8,  3.8, 0.68], [8.6,  3.8, 0.68], [-6.8, 10.6, 0.78], [6.8, 10.8, 0.78],
]) {
  clusterLayout(BENCH_X + dx, gz, { n: 2, size: 2.6, seed: Math.abs(Math.round(dx * 17 + gz * 29)) + 9 }).forEach((c, idx) => {
    const [pts, paint] = makeFlowers(c.scale * sc, idx % 2 ? C.gold : C.cream, idx % 2 ? C.cream : C.gold);
    z2Popups.push({ h: H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.16, sway: 0.48 }), delay: 0.10 });
  });
}

// Bench Duo Vignette Actor
const benchRoot = new H.THREE.Group();
const benchCardPivot = new H.THREE.Group();
benchRoot.add(benchCardPivot);
{
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 64, 12, 128, 64, 118);
  gr.addColorStop(0, 'rgba(52,32,14,0.40)'); gr.addColorStop(0.65, 'rgba(52,32,14,0.18)'); gr.addColorStop(1, 'rgba(52,32,14,0)');
  g.save(); g.scale(1, 0.48); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.restore();
  const shTex = new H.THREE.CanvasTexture(cv); shTex.colorSpace = H.THREE.SRGBColorSpace;
  const sh = new H.THREE.Mesh(new H.THREE.PlaneGeometry(6.3, 1.45), new H.THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.92 }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.025, 0.05);
  benchRoot.add(sh);
}
const benchMeshes = {};
let bpIdx = 0;
for (const [k, img] of Object.entries({ idle: benchIdle, read: benchRead, share: benchShare, laugh: benchLaugh })) {
  const m = imageCard(img, { height: BENCH_H, paper: H.paper, thickness: 0.085, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', maxPx: 1280, seed: 510 + bpIdx++ });
  m.visible = k === 'idle';
  benchCardPivot.add(m);
  benchMeshes[k] = m;
}
const benchPopup = H.popup(null, null, { node: benchRoot, height: BENCH_H, x: BENCH_X, z: BENCH_Z, yaw: 0, sway: 0 });
z2Popups.push({ h: benchPopup, delay: 0.16 });

// ---- 5. Act 1 Runners + Shared 3D Props (Paper Airplane, Boat, Hero Leaves, Ambient Leaves & Birds) ----
const { sisSched, broSched } = buildValidatedSchedules(43.0);
const PPU_S = 749 / 4.55, PPU_B = 705 / 4.05;
const sisterActor = createPuppetActor(H, {
  ppu: PPU_S,
  poses: { stand: { img: sisStand, spineX: 136 }, pass: { img: sisPass, spineX: 138 }, stroll: { img: sisStroll, spineX: 136 }, run: { img: sisRun, spineX: 198 }, wait: { img: sisWait, spineX: 134 } },
  routePts: ACT1_TRAIL.map(([x, z]) => [x, z - 0.26]),
  schedule: sisSched, shadowW: 1.40, shadowD: 0.65, seed: 301,
});
const brotherActor = createPuppetActor(H, {
  ppu: PPU_B,
  poses: { aim: { img: broCoolAim, spineX: 138 }, flick: { img: broCoolFlick, spineX: 120 }, pass: { img: broCoolPass, spineX: 121 }, stroll: { img: broCoolStroll, spineX: 134 }, swing_run: { img: broSwingRun, spineX: 205 }, swing_pass: { img: broSwingPass, spineX: 132 } },
  routePts: ACT1_TRAIL.map(([x, z]) => [x, z + 0.26]),
  schedule: broSched, shadowW: 1.28, shadowD: 0.60, seed: 401,
});

const wingPaint = (col, shadeCol) => (P) => { P.fill(col); P.felt(0.32); P.innerShade(shadeCol, { alpha: 0.25, blurPx: 5 }); };
const planeGroup = new H.THREE.Group();
for (const [sg, col] of [[1, '#f9cf58'], [-1, '#f2be40']]) {
  const pts = sg > 0 ? [[0, 0], [0.78, 0.10], [0, 1.85]] : [[0, 0], [0, 1.85], [-0.78, 0.10]];
  const m = makeCard(pts, { paper: H.paper, thickness: 0.03, edgeWidth: 0.035, edgeColor: '#5c3618', seed: sg > 0 ? 611 : 612, back: 'mirror', folds: [sg > 0 ? 'left' : 'right'], paint: wingPaint(col, '#b87a14') });
  const piv = new H.THREE.Group(); m.rotation.x = Math.PI / 2; m.position.z = -0.90; piv.rotation.z = sg * 0.36; piv.add(m);
  planeGroup.add(piv);
}
const keelMesh = makeCard([[0, 0], [0.30, 0.20], [0, 1.75]], { paper: H.paper, thickness: 0.025, edgeWidth: 0.03, edgeColor: '#5c3618', seed: 613, back: 'mirror', folds: ['left'], paint: wingPaint('#d99622', '#8c580c') });
keelMesh.rotation.y = Math.PI / 2; keelMesh.rotation.x = Math.PI / 2; keelMesh.position.z = -0.90;
planeGroup.add(keelMesh);
H.scene.add(planeGroup);

const D2 = P2.draw2;
const boatPiece = P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#e86834'); D2.poly(gg, [[-1.15, 0.40], [1.15, 0.40], [0.75, 0], [-0.75, 0]]);
  gg.fillStyle = ink(C.cream); D2.poly(gg, [[0, 0.38], [-0.55, 0.38], [0, 1.22]]);
  gg.fillStyle = ink('#f5e6c4'); D2.poly(gg, [[0, 0.38], [0.58, 0.38], [0, 1.08]]);
}, { w: 2.4, h: 1.32, name: 'paper boat' });
const boatGroup = new H.THREE.Group();
boatGroup.add(makeCard(boatPiece[0], { paper: H.paper, seed: 601, paint: boatPiece[1], folds: ['bottom'], pxPerUnit: 100 }));
H.scene.add(boatGroup);

function make3DPaperLeaf(scale = 1.0, colA = C.leafEmerald, colB = C.leafSpring, seed = 701) {
  const g = new H.THREE.Group();
  for (const [sg, col] of [[1, colA], [-1, colB]]) {
    const pts = sg > 0
      ? [[0, 0], [0.24 * scale, 0.22 * scale], [0.30 * scale, 0.56 * scale], [0.16 * scale, 0.88 * scale], [0, 1.05 * scale]]
      : [[0, 0], [0, 1.05 * scale], [-0.16 * scale, 0.88 * scale], [-0.30 * scale, 0.56 * scale], [-0.24 * scale, 0.22 * scale]];
    const m = makeCard(pts, { paper: H.paper, thickness: 0.022, edgeWidth: 0.024, edgeColor: '#2d4d22', seed: seed + (sg > 0 ? 1 : 2), back: 'mirror', folds: [sg > 0 ? 'left' : 'right'], paint: (P) => { P.fill(col); P.felt(0.30); } });
    const piv = new H.THREE.Group(); m.rotation.x = Math.PI / 2; m.position.z = -0.52 * scale; piv.rotation.z = sg * 0.26; piv.add(m);
    g.add(piv);
  }
  return g;
}
const letterLeafGroup = make3DPaperLeaf(0.88, '#4ba64c', '#63be56', 710);
const prankLeafGroup = make3DPaperLeaf(0.86, '#52ad4d', '#6cc858', 720);
H.scene.add(letterLeafGroup, prankLeafGroup);

const zLeaves = [
  { g: make3DPaperLeaf(0.82, C.leafSpring, C.leafGold, 731), x0: -6.4, z0: 11.8, vx: 0.42, vz: -0.22, period: 5.6, ph: 0.4 },
  { g: make3DPaperLeaf(0.78, C.leafEmerald, C.leafSpring, 733), x0: 6.2, z0: 11.2, vx: -0.38, vz: -0.20, period: 6.0, ph: 2.3 },
  { g: make3DPaperLeaf(0.68, C.leafEmerald, C.leafSpring, 741), x0: -6.8, z0: 2.4, vx: 0.24, vz: -0.28, period: 6.2, ph: 1.1 },
  { g: make3DPaperLeaf(0.66, C.leafGold, C.leafSpring, 743), x0:  6.6, z0: 2.2, vx: -0.22, vz: -0.25, period: 6.4, ph: 3.2 },
  { g: make3DPaperLeaf(0.60, C.leafSpring, C.leafGold, 751), x0: -3.6, z0: -6.8, vx: 0.36, vz: -0.35, period: 6.5, ph: 1.9 },
  { g: make3DPaperLeaf(0.58, C.leafGold, C.leafSpring, 753), x0:  3.8, z0: -7.4, vx: -0.34, vz: -0.32, period: 6.5, ph: 3.8 },
];
for (const lf of zLeaves) H.scene.add(lf.g);

const zBirds = [];
for (let i = 0; i < 6; i++) {
  const bg = new H.THREE.Group();
  const wings = [-1, 1].map((sg) => {
    const wPts = sg > 0 ? [[0, 0], [0.60, 0.13], [0, 0.54]] : [[0, 0], [0, 0.54], [-0.60, 0.13]];
    const wm = makeCard(wPts, { paper: H.paper, thickness: 0.024, edgeWidth: 0.024, seed: 800 + i * 2 + (sg > 0 ? 1 : 0), back: 'mirror', folds: [], paint: (P) => { P.fill(i % 2 ? '#fffdf7' : '#f7efe0'); P.felt(0.28); } });
    wm.rotation.x = Math.PI / 2; wm.position.z = -0.27;
    const wp = new H.THREE.Group(); wp.add(wm); bg.add(wp);
    return wp;
  });
  H.scene.add(bg);
  zBirds.push({ group: bg, wings, idx: i });
}

// ---- 6. Mode 1 Exclusive: Tactile Deckle-Edge Cotton-Paper Page-Turn Curtain (`#cotton-page-turn`) ----
let pageTurnEl = null;
if (IS_BOOK) {
  pageTurnEl = document.createElement('div');
  pageTurnEl.id = 'cotton-page-turn';
  Object.assign(pageTurnEl.style, {
    position: 'fixed', top: '-4vh', left: '0', width: '138vw', height: '108vh', zIndex: '18',
    pointerEvents: 'none', display: 'none', willChange: 'transform',
    background: 'linear-gradient(90deg, #e7d7b4 0%, #f9f2e1 14%, #fcf7ea 52%, #f4ead2 88%, #dfcea8 100%)',
    boxShadow: '-28px 0 48px rgba(42, 26, 10, 0.34), 28px 0 48px rgba(42, 26, 10, 0.30)',
    borderLeft: '3px solid rgba(118, 86, 48, 0.45)',
    borderRight: '3px solid rgba(118, 86, 48, 0.38)',
  });
  pageTurnEl.innerHTML = `
    <div style="position:absolute; inset:0; background:linear-gradient(90deg, rgba(90,60,28,0.10) 0%, rgba(255,252,244,0.45) 22%, rgba(255,250,238,0) 55%, rgba(90,60,28,0.08) 100%);"></div>
  `;
  document.body.appendChild(pageTurnEl);
}

const poemCtrl = createDualPoemController(H.THREE, H.scene, [
  {
    line1: '天空没有留下翅膀的痕迹',
    line2: '但风知道，你们刚刚并肩飞过',
    skyTop: '3.0%', skyLeft: '34.8%',
    skyWindow: [2.90, 3.75, 9.35, 10.05],
    groundWindow: [2.20, 3.00, 6.20, 7.20],
    groundPos: [1.35, 0.045, 5.6],
    interWindow: [0, 0.01, 1.25, 1.90],
  },
  {
    line1: '树叶在风里写满绿色的信',
    line2: '一个负责念出声，一个负责笑出声',
    skyTop: '2.8%', skyLeft: '34.2%',
    skyWindow: [ACT2_START + 2.75, ACT2_START + 3.65, ACT2_START + 8.85, ACT2_START + 9.65],
    groundWindow: [ACT2_START + 2.30, ACT2_START + 3.10, ACT2_START + 8.60, ACT2_START + 9.55],
    groundPos: [BENCH_X, 0.045, 5.1],
    interWindow: [ACT2_START - 0.10, ACT2_START + 0.35, ACT2_START + 1.45, ACT2_START + 2.10],
  },
]);

// ---- 7. Cues, Pop-Up Fold/Unfold & Step Loop ----
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 88, wind: [0.82, 0.22] });
life.fallers({ count: 32, cut: 'leaf', colors: ['#7ea34e', '#9ec062', '#e8c44a', C.poppy], size: [0.14, 0.23], fall: [0.46, 0.80], sway: 0.70 });
life.motes({ count: 42, colors: ['#fff7c8', '#ffe596'], size: [0.032, 0.055], speed: [0.18, 0.35], height: [0.4, 3.2], rise: 0.06, glow: 1.12 });

let bridgeOpened = false;
let curBenchPose = 'idle', lastBenchSwitch = -99;
let curPlaneXYZ = [-12.2, 4.20, 3.5];

H.cue(0.02, () => {
  z1InitialPopups.forEach((h) => H.fold(h, true, 0));
  H.fold(sisterActor.popup, true, 0);
  H.fold(brotherActor.popup, true, 0);
  for (const d of z1Dominoes) {
    if (d.x < -3.0) { d.triggered = true; H.fold(d.handle, true, 0); }
    else d.triggered = false;
  }
});

if (IS_BOOK) {
  // Mode 1 (`12_book`): Fold ALL Zone 1 pop-ups flat onto the book spread at `t = 10.18s`, then unfold Zone 2 at `t = 11.68s`!
  H.cue(10.18, () => {
    z1AllHandles.forEach((h, idx) => H.fold(h, false, (idx % 8) * 0.035));
  });
  H.cue(11.68, () => {
    for (const p of z2Popups) H.fold(p.h, true, p.delay);
  });
} else {
  // Mode 2 (`12_onetake`): Unfold Zone 2 woodland clearing & bench right at `t = 10.55s` as camera sweeps behind `wipeTrees`!
  H.cue(10.55, () => {
    for (const p of z2Popups) H.fold(p.h, true, p.delay);
  });
}

H.onRestart(() => {
  life.reset(H.target);
  sisterActor.reset();
  brotherActor.reset();
  bridgeOpened = false;
  for (const d of z1Dominoes) d.triggered = false;
  curBenchPose = 'idle';
  lastBenchSwitch = -99;
  for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === 'idle';
  if (pageTurnEl) pageTurnEl.style.display = 'none';
});

H.onStep((t, dt) => {
  life.update(dt, H.target);
  for (const w of pinwheelHeads) w.rotation.z = -t * 2.4;

  // Cotton-paper page-turn sweep (`11.02s .. 11.86s` in `12_book`, covering 100% of screen around `t_cut = 11.44s`!)
  if (pageTurnEl) {
    if (t > 11.00 && t < 11.88) {
      const u = (t - 11.00) / 0.88;
      const ease = u * u * (3 - 2 * u);
      const txVw = 104 - ease * 246; // +104vw -> -142vw (width 138vw covers [0..100vw] throughout u in [0.42..0.58]!)
      pageTurnEl.style.display = 'block';
      pageTurnEl.style.transform = `translate3d(${txVw.toFixed(2)}vw, 0, 0) skewX(${(-2.5 * Math.sin(u * Math.PI)).toFixed(2)}deg)`;
    } else {
      pageTurnEl.style.display = 'none';
    }
  }

  // ---- Zone 1 Update (`t < ACT2_START`) ----
  const inAct1 = t < 10.80;
  const sisState = sisterActor.update(Math.min(t, 10.80), dt);
  const broState = brotherActor.update(Math.min(t, 10.80), dt);
  // Hide standing runner cards cleanly once they have run off-screen right (`t >= 9.68s`) so panning right never shows frozen runners!
  sisterActor.popup.group.visible = t < 9.68;
  brotherActor.popup.group.visible = t < 9.68;

  if (inAct1) {
    const leadX = Math.max(t >= 0.55 ? evalPlaneSmooth(t - 0.55)[0] + 3.0 : -3.0, sisState.x + 8.5);
    let starts = 0;
    for (const d of z1Dominoes) {
      if (!d.triggered && starts < 5 && d.x <= leadX) {
        d.triggered = true; starts++;
        H.fold(d.handle, true, (starts - 1) * 0.045);
      }
    }
    if (!bridgeOpened && leadX >= BRIDGE.x - 4.8) { bridgeOpened = true; H.fold(bridgePopup, true, 0); }
  }

  boatGroup.visible = t < (IS_BOOK ? 10.65 : 11.20);
  if (boatGroup.visible) {
    const bz = -10.8 + Math.min(t, 11.2) * 1.55;
    boatGroup.position.set(streamX(bz), 0.06 + Math.sin(t * 3.0) * 0.03, bz);
    boatGroup.rotation.set(0.04 * Math.sin(t * 2.4), 0.12, 0.05 * Math.cos(t * 2.1));
  }

  // ---- Shared Golden 3D Paper Airplane (Act 1 Meadow Flight -> Act 2 Woodland Landing!) ----
  const t2 = t - ACT2_START;
  if (t < 0.55) {
    planeGroup.visible = false;
    curPlaneXYZ = [-12.2, 4.20, 3.5];
  } else if (t < ACT2_START - 0.15) {
    planeGroup.visible = t < 9.60;
    const dtThrow = t - 0.55;
    const [px, py, pz] = evalPlaneSmooth(dtThrow);
    const [px2, py2, pz2] = evalPlaneSmooth(dtThrow + 0.06);
    curPlaneXYZ = [px, py, pz];
    const vx = px2 - px, vy = py2 - py, vz = pz2 - pz;
    planeGroup.position.set(px, py, pz);
    planeGroup.rotation.order = 'YXZ';
    planeGroup.rotation.set(-Math.atan2(vy, Math.max(1e-4, Math.hypot(vx, vz))), Math.atan2(vx, vz), -0.24 * Math.sin(Math.min(1, dtThrow / 4.2) * Math.PI));
  } else {
    planeGroup.visible = t >= ACT2_START;
    const pl = evalAct2Plane(Math.max(0, t2));
    const wx = BENCH_X + pl.pos[0], wy = pl.pos[1], wz = pl.pos[2];
    curPlaneXYZ = [wx, wy, wz];
    planeGroup.position.set(wx, wy, wz);
    planeGroup.rotation.order = 'YXZ';
    if (pl.landed) {
      planeGroup.rotation.set(0.04, 0.92, -0.08);
    } else {
      const pl2 = evalAct2Plane(Math.min(PLANE_LAND_TIME, Math.max(0, t2) + 0.05));
      const vx = pl2.pos[0] - pl.pos[0], vy = pl2.pos[1] - pl.pos[1], vz = pl2.pos[2] - pl.pos[2];
      planeGroup.rotation.set(-Math.atan2(vy, Math.max(1e-4, Math.hypot(vx, vz))), Math.atan2(vx, vz), 0.28 * Math.sin((Math.max(0, t2) / PLANE_LAND_TIME) * Math.PI));
    }
  }

  // ---- Zone 2 Bench Duo & Leaves (`t2 >= 0`) ----
  const bBeat = getAct2BeatAt(Math.max(0, t2));
  const nextPose = t2 >= 0 ? bBeat.pose : 'idle';
  if (nextPose !== curBenchPose) {
    curBenchPose = nextPose;
    lastBenchSwitch = t;
    for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === curBenchPose;
  }
  const dtSw = Math.max(0, t - lastBenchSwitch);
  const pulse = dtSw < 0.14 ? Math.sin((dtSw / 0.14) * Math.PI) : 0;
  benchCardPivot.scale.set(1 + pulse * 0.008, 1 + pulse * 0.010, 1);
  benchCardPivot.rotation.z = Math.sin(t * 1.35) * 0.0025;

  const ll = t2 >= 0 ? evalLetterLeaf(t2) : null;
  letterLeafGroup.visible = !!ll;
  if (ll) {
    letterLeafGroup.position.set(BENCH_X + ll.pos[0], ll.pos[1], ll.pos[2]);
    letterLeafGroup.rotation.set(0.22, ll.yaw, ll.roll);
  }
  const plf = t2 >= 0 ? evalPrankLeaf(t2) : null;
  prankLeafGroup.visible = !!plf;
  if (plf) {
    prankLeafGroup.position.set(BENCH_X + plf.pos[0], plf.pos[1], plf.pos[2]);
    prankLeafGroup.rotation.set(0.18, plf.yaw, plf.roll);
  }

  for (const lf of zLeaves) {
    lf.g.visible = t >= ACT2_START - 0.6;
    if (!lf.g.visible) continue;
    const u = ((Math.max(0, t2) + lf.ph) % lf.period) / lf.period;
    const cyc = u * lf.period;
    lf.g.visible = u > 0.03 && u < 0.96;
    lf.g.position.set(BENCH_X + lf.x0 + lf.vx * cyc + Math.sin(t * 1.9 + lf.ph) * 0.55, 8.6 - u * 6.9, lf.z0 + lf.vz * cyc);
    lf.g.rotation.set(0.32 * Math.sin(t * 2.4 + lf.ph), t * 1.1 + lf.ph, 0.38 * Math.cos(t * 2.1 + lf.ph));
  }

  for (const b of zBirds) {
    const inZ2 = t >= ACT2_START;
    const bt = inZ2 ? (t2 - (3.1 + b.idx * 0.36)) : (t - (2.80 + b.idx * 0.28));
    const dur = inZ2 ? 6.2 : 7.6;
    if (bt < 0 || bt > dur || (inZ2 && b.idx >= 4)) { b.group.visible = false; continue; }
    b.group.visible = true;
    const u = bt / dur;
    const ox = inZ2 ? (BENCH_X - 6.2 + b.idx * 1.4) : (-5.5 + (b.idx % 3) * 2.0 - b.idx * 0.4);
    const bx = ox + u * (inZ2 ? 18.0 : 25.0), bz = (inZ2 ? 10.5 : 12.5) - u * 34.5, by = 4.4 + (b.idx % 2) * 0.45 + u * 3.6;
    const flap = Math.sin(t * 14.0 + b.idx * 1.3) * 0.55;
    b.wings[0].rotation.z = -flap - 0.15; b.wings[1].rotation.z = flap + 0.15;
    b.group.position.set(bx, by, bz);
    b.group.rotation.order = 'YXZ';
    b.group.rotation.set(-0.08, Math.atan2(inZ2 ? 18.0 : 25.0, -34.5), -0.15);
  }
});

// ---- 8. Camera Trajectories & Structured Combo Beats (`12_book` vs `12_onetake`) ----
const CUTS = IS_BOOK ? [11.44] : [];
const sm = (u) => u * u * (3 - 2 * u);

function interpKeyframes(keys, t) {
  if (t <= keys[0].t) return keys[0];
  if (t >= keys[keys.length - 1].t) return keys[keys.length - 1];
  let idx = 0;
  while (idx < keys.length - 2 && t >= keys[idx + 1].t) idx++;
  const a = keys[idx], b = keys[idx + 1];
  const u = sm(Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-5, b.t - a.t))));
  const lerp = (x, y) => x + (y - x) * u;
  return {
    tgt: [lerp(a.tgt[0], b.tgt[0]), lerp(a.tgt[1], b.tgt[1]), lerp(a.tgt[2], b.tgt[2])],
    dist: lerp(a.dist, b.dist),
    pitchDeg: lerp(a.pitchDeg, b.pitchDeg),
    azim: lerp(a.azim, b.azim),
    focusBand: lerp(a.focusBand, b.focusBand),
    maxBlur: lerp(a.maxBlur, b.maxBlur),
  };
}

const BOOK_KEYS_PART1 = [
  { t:  0.00, tgt: [-9.8, 2.55, 3.2], dist: 22.0, pitchDeg: 17.2, azim:  0.050, focusBand: 0.52, maxBlur: 8.5 },
  { t:  2.70, tgt: [-2.4, 3.30, 2.0], dist: 35.5, pitchDeg: 16.2, azim:  0.025, focusBand: 0.70, maxBlur: 7.2 },
  { t:  5.40, tgt: [ 4.8, 3.55, 1.0], dist: 37.5, pitchDeg: 16.2, azim:  0.005, focusBand: 0.74, maxBlur: 7.0 },
  { t:  8.10, tgt: [ 7.6, 3.45, 0.7], dist: 34.0, pitchDeg: 16.6, azim: -0.010, focusBand: 0.70, maxBlur: 7.2 },
  { t: 10.15, tgt: [ 7.4, 3.55, 0.8], dist: 34.8, pitchDeg: 16.5, azim: -0.010, focusBand: 0.72, maxBlur: 7.0 },
  { t: 11.43, tgt: [ 7.4, 3.10, 0.8], dist: 40.5, pitchDeg: 24.8, azim:  0.000, focusBand: 0.78, maxBlur: 6.2 },
];
const BOOK_KEYS_PART2 = [
  { t: 11.44, tgt: [BENCH_X - 0.65, 2.85, 1.15], dist: 34.2, pitchDeg: 23.2, azim: -0.055, focusBand: 0.64, maxBlur: 7.8 },
  { t: 12.55, tgt: [BENCH_X - 0.55, 2.45, 1.10], dist: 27.6, pitchDeg: 16.5, azim: -0.048, focusBand: 0.53, maxBlur: 9.0 },
  { t: 15.05, tgt: [BENCH_X + 0.12, 2.48, 0.90], dist: 22.4, pitchDeg: 15.4, azim:  0.010, focusBand: 0.56, maxBlur: 8.6 },
  { t: 18.30, tgt: [BENCH_X - 0.04, 2.55, 0.85], dist: 19.8, pitchDeg: 14.8, azim:  0.032, focusBand: 0.58, maxBlur: 8.4 },
  { t: 21.60, tgt: [BENCH_X + 0.00, 2.82, 0.85], dist: 22.0, pitchDeg: 15.4, azim:  0.015, focusBand: 0.60, maxBlur: 8.2 },
];

const ONETAKE_KEYS = [
  { t:  0.00, tgt: [-9.8, 2.55, 3.2], dist: 22.0, pitchDeg: 17.2, azim:  0.050, focusBand: 0.52, maxBlur: 8.5 },
  { t:  2.70, tgt: [-2.4, 3.30, 2.0], dist: 35.5, pitchDeg: 16.2, azim:  0.025, focusBand: 0.70, maxBlur: 7.2 },
  { t:  5.40, tgt: [ 4.8, 3.55, 1.0], dist: 37.5, pitchDeg: 16.2, azim:  0.005, focusBand: 0.74, maxBlur: 7.0 },
  { t:  8.10, tgt: [ 7.6, 3.45, 0.7], dist: 34.0, pitchDeg: 16.6, azim: -0.010, focusBand: 0.70, maxBlur: 7.2 },
  { t: 10.10, tgt: [ 7.4, 3.55, 0.8], dist: 34.8, pitchDeg: 16.5, azim: -0.010, focusBand: 0.72, maxBlur: 7.0 },
  // Continuous One-Take truck right behind foreground bokeh oak boughs (`x=24.8..31.4, z=16.2`) into Woodland Bench Clearing!
  { t: 11.95, tgt: [BENCH_X - 0.65, 2.45, 1.15], dist: 28.2, pitchDeg: 16.6, azim: -0.050, focusBand: 0.52, maxBlur: 9.2 },
  { t: 14.85, tgt: [BENCH_X + 0.12, 2.48, 0.90], dist: 22.4, pitchDeg: 15.4, azim:  0.010, focusBand: 0.56, maxBlur: 8.6 },
  { t: 18.10, tgt: [BENCH_X - 0.04, 2.55, 0.85], dist: 19.8, pitchDeg: 14.8, azim:  0.032, focusBand: 0.58, maxBlur: 8.4 },
  { t: 21.40, tgt: [BENCH_X + 0.00, 2.82, 0.85], dist: 22.0, pitchDeg: 15.4, azim:  0.015, focusBand: 0.60, maxBlur: 8.2 },
];

const evalShotCam = (t) => {
  const c = IS_BOOK
    ? (t < 11.44 ? interpKeyframes(BOOK_KEYS_PART1, t) : interpKeyframes(BOOK_KEYS_PART2, t))
    : interpKeyframes(ONETAKE_KEYS, t);
  return {
    tgt: c.tgt, yaw: c.azim, dist: c.dist, pitchDeg: c.pitchDeg, focusBand: c.focusBand, focusZ: c.tgt[2], maxBlur: c.maxBlur,
    pos: polarCameraPos({ target: c.tgt, azim: c.azim, pitchDeg: c.pitchDeg, dist: c.dist, time: t, drift: 0.14 }),
  };
};

const COMBO_BEATS = [
  ...ACT1_BEATS.map((b, i) => ({
    id: `1-${b.id}`,
    t0: b.t0,
    t1: i === ACT1_BEATS.length - 1 ? 10.15 : b.t1,
    title: b.title,
    envNote: b.envNote,
  })),
  {
    id: 'T1→2',
    t0: 10.15,
    t1: ACT2_START,
    isTransition: true,
    title: IS_BOOK ? '折页合拢 · 棉纸翻页' : '前景树影擦镜 · 长镜横移',
    envNote: IS_BOOK ? '第一幕立牌折平合拢 -> 手作棉纸翻页 -> 第二幕林间与木长椅弹起' : '不切镜头向右推进树林，贴近穿过极近景柔焦树冠露出林间长椅',
  },
  ...ACT2_BEATS.map((b) => ({
    id: `2-${b.id}`,
    t0: +(ACT2_START + b.t0).toFixed(2),
    t1: +(ACT2_START + b.t1).toFixed(2),
    title: b.title,
    envNote: b.envNote,
  })),
];
const getComboBeat = (t) => COMBO_BEATS.find((b) => t >= b.t0 && t <= b.t1) || COMBO_BEATS[COMBO_BEATS.length - 1];

const cont = checkContinuity(evalShotCam, { duration: TOTAL_DURATION, fps: 30, cuts: CUTS });

let freeCamOverride = null;
window.__comboDebug = {
  mode: MODE_KEY,
  act2Start: ACT2_START,
  totalDuration: TOTAL_DURATION,
  cameraContinuity: cont,
  getState: (t) => ({
    inAct2: t >= ACT2_START,
    benchPose: curBenchPose,
    runnersVisible: sisterActor.popup.group.visible || brotherActor.popup.group.visible,
    pageTurnVisible: !!(pageTurnEl && pageTurnEl.style.display !== 'none'),
    plane: curPlaneXYZ,
  }),
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
};

H.setCameraController((t, dt, ctx) => {
  const c = freeCamOverride || evalShotCam(t);
  ctx.target.set(...c.tgt);
  ctx.camera.position.set(...c.pos);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(c.tgt[0], c.tgt[1], c.focusZ ?? c.tgt[2]);
  ctx.post.o.focusBand = c.focusBand;
  ctx.post.o.maxBlur = c.maxBlur;
  ctx.fitShadow(ctx.lights, ctx.target);
  poemCtrl.update(t);
});

H.setMusicRenderer((sec, sr, from) => renderSunnyScore(sec, sr, from));
H.start();

window.__studio = mountStudioHUD({
  actKey: MODE_KEY,
  actLabel: IS_BOOK ? '连播一 · 折页翻书' : '连播二 · 树影长镜',
  beats: COMBO_BEATS,
  duration: TOTAL_DURATION,
  getBeat: getComboBeat,
  poemCtrl,
  evalShotCam,
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
  getActorsTelemetry: () => {
    const t = window.__papercraft?.time ?? 0;
    if (t < ACT2_START) {
      const s = sisterActor.getState(), b = brotherActor.getState();
      return { phase: 1, sis: `${s.actionName} [${s.curUpper}]`, bro: `${b.actionName} [${b.curUpper}]`, plane: curPlaneXYZ.map((v) => +v.toFixed(1)) };
    }
    const b2 = getAct2BeatAt(t - ACT2_START);
    return { phase: 2, sis: `${b2.sisDesc} [bench:${curBenchPose}]`, bro: `${b2.broDesc} [bench:${curBenchPose}]`, plane: curPlaneXYZ.map((v) => +v.toFixed(1)) };
  },
  formatTelemetry: (tel, pMode) => [
    `姐 (P${tel.phase}): ${tel.sis}`,
    `弟 (P${tel.phase}): ${tel.bro}`,
    `信物飞机: (${tel.plane.join(', ')}) | 诗句: ${pMode}`,
  ],
});
