// papercraft_film / journey_act1_2.js
// Act 1 V7 — Driven by Structured `timeline_act1.js` + Smooth Single-Spline Plane + Toggleable Poem Modes + Studio HUD!
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { bridge } from './examples/built-ground.js';
import { createHarness } from './harness.js';
import { loadImage, createPuppetActor } from './runners.js?v=21';
import { renderSunnyScore } from './sunny_music.js?v=21';
import { DURATION, buildValidatedSchedules, evalPlaneSmooth } from './timeline_act1.js?v=21';
import { createPoemController } from './poem_modes.js?v=26';
import { mountStudioHUD } from './studio_hud.js?v=26';

const C = {
  stock: '#fff8e8',
  ground: '#dfe4bc',
  washA: '#ced89c',
  washB: '#dfe5b6',
  washC: '#c3d18d',
  washSun: '#f2eab9',
  path: '#f8efd3',
  river: '#4fa89f',
  riverDeep: '#2f7e76',
  foam: '#faf2dd',
  hillFar: '#6d8350',
  hillMid: '#869c5d',
  hillNear: '#a5b86d',
  treeA: '#5c7a42',
  treeB: '#738f4d',
  treeC: '#89a357',
  trunk: '#784e2f',
  poppy: '#e86834',
  gold: '#f4c438',
  cream: '#faf2dd',
  skyBlue: '#78abc2',
  wood: '#b37740',
};

const V = '?v=16';
const [
  sisStand, sisPass, sisStroll, sisRun, sisWait,
  broCoolAim, broCoolFlick, broCoolPass, broCoolStroll, broSwingRun, broSwingPass,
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
]);

// ---- 1. Gentle 3D Winding Stage Geography (max ~15° tangent yaw so characters stay in warm 3/4 view with zero crab-drift!) ----
const BRIDGE = { x: 8.5, z: 0.4, yaw: Math.PI / 2 };
const streamX = (z) => 8.5 - (z - 0.4) * 0.36 + Math.sin(z * 0.16 + 0.5) * 1.1;

const TRAIL_CTRL = [
  [-16.5,  3.5],
  [-10.5,  2.8],
  [ -4.5,  1.8],
  [  2.0,  0.6],
  [  8.5,  0.4],
  [ 14.5,  0.3],
  [ 21.5, -1.6],
  [ 30.8, -4.0],
];
const trailLine = P2.pathLine(TRAIL_CTRL);

const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -68, x1: 68, z0: -62, z1: 42 },
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  view: { pitch: 18.5, dist: 38, fov: 26, target: [0, 3.0, 1.5] },
  light: {
    key: '#ffe7b8', ki: 3.35, keyDir: [-0.72, 0.86, 0.68],
    fill: '#f8ebd4', fi: 1.02, sky: '#fff9e6', skyG: '#b2ad84', si: 0.52,
    leak: '#926328', softness: 0.26, maxPenumbra: 1.4, shadowExtent: 58, distance: 110,
  },
  lens: {
    focusBand: 0.64, ramp: 0.32, maxBlur: 8.5, aoTint: '#5e3e16', shadowTint: '#3b260f',
    haze: '#f5ebb8', hazeStart: 38, hazeEnd: 108, hazeAmount: 0.22, greenDesat: 0.08, exposure: 0.89, contrast: 1.13,
  },
});

// ---- 2. Printed Meadow Sheet ----
const rnd = P2.rng(2026);
H.printGround(({ g, ppu, X, Z, washes, torn, bandOf, line, drifts }) => {
  washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
  for (const [px, pz, rx, rz] of [[-14, -4, 9, 5], [-2, 6, 8.5, 4.5], [16, -7, 9.5, 5], [-8, -15, 10, 5], [22, -2, 8.5, 4.5]]) {
    torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 6, depth: 0.15, wobble: 0.08, n: 64 }), P2.rgba(C.washSun, 0.56), 'rgba(252,246,226,0.22)');
  }
  const streamPts = [];
  for (let z = -54; z <= 36; z += 1.4) streamPts.push([streamX(z), z]);
  torn(bandOf(streamPts, 2.55), '#f5ebd0');
  torn(bandOf(streamPts, 2.05), C.river, 'rgba(252,244,225,0.35)');
  line(streamPts, 2.1, P2.rgba(C.riverDeep, 0.46));
  for (let k = 0; k < 240; k++) {
    const sz = -50 + rnd() * 82, sx = streamX(sz) + (rnd() - 0.5) * 2.8, l = (0.5 + rnd() * 0.85) * ppu;
    g.strokeStyle = k % 3 ? P2.rgba(C.foam, 0.82) : P2.rgba(C.riverDeep, 0.62);
    g.lineWidth = 0.09 * ppu;
    g.beginPath(); g.moveTo(X(sx) - l * 0.3, Z(sz) - l * 0.4); g.lineTo(X(sx) + l * 0.3, Z(sz) + l * 0.4); g.stroke();
  }
  torn(bandOf(trailLine.pts, 1.68), C.path);
  line(trailLine.pts, 1.48, P2.rgba('#fff9ea', 0.58));
  drifts((x, y) => {
    if (rnd() < 0.72) {
      g.strokeStyle = P2.rgba('#768d4c', 0.68); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke();
    } else {
      g.fillStyle = rnd() < 0.45 ? C.poppy : rnd() < 0.78 ? C.gold : C.cream;
      g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill();
    }
  });
});

const streamDist = (x, z) => Math.abs(x - streamX(z)) * 0.92;

// ---- 3. Lateral 3D Wooden Arch Bridge & Live Toggleable Poem Controller ----
const bridgeNode = bridge({
  span: 11.6, width: 3.9, rampAngle: 18, crownAngle: 5, railH: 0.56,
  lean: 16, arch: 0.68, style: 'wood', colors: { wood: C.wood }, paper: H.paper, seed: 66,
  print: H.cardOpts(BRIDGE.x, BRIDGE.z),
});
const bridgePopup = H.popup(null, null, { node: bridgeNode, height: 2.3, x: BRIDGE.x, z: BRIDGE.z, yaw: BRIDGE.yaw, self: true });
H.walk.add(bridgeNode);

const poemCtrl = createPoemController(H.THREE, H.scene);

// ---- 4. Multi-Plane Pop-Up World (with open upper-left sky clearing for Mode A sky poem!) ----
const dominoPieces = [];
const registerDomino = (handle, x, z) => { dominoPieces.push({ handle, x, z, triggered: false }); return handle; };

const paintHill = (col, dotCol) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.35); P.felt(0.42);
  P.layer((g) => { g.fillStyle = P2.mix(col, '#f8f0cb', 0.38); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f8f0cb', 0.38), { lip: 0.8, shadow: 0.7 });
  P.marks('dot', { color: dotCol, alpha: 0.8, size: 0.045, density: 0.5 });
  P.innerShade(P2.shade(col, -0.48), { alpha: 0.3, blurPx: 8 });
};

const backdropPopups = [];
// Low distant hills (`hh = 4.6..6.8`) so the upper third of the frame is clean, open, warm cream-paper sky!
for (const [hx, hz, hw, hh, hc] of [
  [-34, -30, 26, 6.2, C.hillFar], [-9, -32, 28, 5.2, C.hillFar], [17, -31, 28, 6.4, C.hillFar], [40, -29, 26, 6.8, C.hillFar],
  [-24, -21, 20, 4.8, C.hillMid], [2, -22, 21, 4.4, C.hillMid], [26, -21, 21, 5.2, C.hillMid],
  [-13, -15, 15, 3.8, C.hillNear], [18, -15, 16, 4.2, C.hillNear],
]) {
  const layers = [0, 1, 2].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
    paint: paintHill(P2.shade(hc, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream),
    z: k * 0.55,
  }));
  backdropPopups.push(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz }));
}

const paintTree = (col) => (P) => {
  const { box } = P;
  P.fill(P2.shade(col, -0.14)); P.felt(0.45);
  P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.08, 0, box.w * 0.16, box.h * 0.34); }, C.trunk, { shadow: 0.8, lip: 0.6 });
  P.layer((g) => { g.fillStyle = col; g.beginPath(); g.arc(0, box.h * 0.63, box.w * 0.42, 0, Math.PI * 2); g.fill(); }, col, { shadow: 1, lip: 1 });
  P.marks('leaf', { color: P2.mix(col, '#f7eca8', 0.42), alpha: 0.72, size: 0.11, density: 0.85, region: { ...box, y0: box.h * 0.28 } });
};

for (const [tx, tz, th, tc] of [
  [-23, -5.5, 7.8, C.treeA], [-16.5, -8.0, 8.0, C.treeB], [-9.5, -7.5, 6.8, C.treeC],
  [-3.0, -9.2, 6.6, C.treeA], [2.5, -8.5, 6.4, C.treeB], [15.8, -8.2, 8.2, C.treeA],
  [21.5, -10.5, 8.6, C.treeC], [27.5, -12.0, 9.0, C.treeB], [17.0, -14.0, 8.6, C.treeB],
]) {
  if (streamDist(tx, tz) < 3.4) continue;
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.38, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
  registerDomino(H.popup(pts, paintTree(tc), { x: tx, z: tz, cross: true, sway: 0.3 }), tx, tz);
}

const pinwheelHeads = [];
for (const [px, pz, pcol] of [[-14.5, 0.2, C.skyBlue], [-5.8, -1.6, C.poppy], [1.2, -2.5, C.gold], [13.8, -5.0, C.poppy]]) {
  const postP = registerDomino(H.popup(P2.shape.roundedRect(0.26, 3.4, 0.06), (P) => { P.fill(C.wood); P.felt(0.4); }, { x: px, z: pz }), px, pz);
  const wPts = P2.shape.radial(rnd, { cx: 0, cy: 0, rx: 0.98, ry: 0.98, lobes: 4, depth: 0.38, n: 72 });
  const wCard = makeCard(wPts, { paper: H.paper, seed: 51, paint: (P) => { P.fill(pcol); P.marks('stripe', { color: C.cream, alpha: 0.68, size: 0.16 }); }, folds: [] });
  wCard.position.set(0, 3.25, 0.12);
  postP.pivot.add(wCard);
  pinwheelHeads.push(wCard);
}

const makeFlowers = (sc = 1, c1 = C.gold, c2 = C.poppy) => {
  const w = 3.2 * sc, h = 2.4 * sc;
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

for (let gx = -22; gx <= 26; gx += 5.2) {
  for (const gz of [-5.5, -2.8, 6.8, 13.4]) {
    const jx = gx + (rnd() - 0.5) * 1.8, jz = gz + (rnd() - 0.5) * 0.8;
    // Keep lawn open around Mode B ground-printed poem (`x = 1.2, z = 5.8`)
    if (Math.hypot(jx - 1.2, jz - 5.8) < 5.6) continue;
    if (streamDist(jx, jz) < 3.1 || trailLine.dist(jx, jz) < 2.6 || (Math.abs(jx - BRIDGE.x) < 6.2 && Math.abs(jz - BRIDGE.z) < 3.2)) continue;
    const isExtremeFg = jz > 10.5, isNear = jz > 3.5;
    const sc = isExtremeFg ? 0.70 : isNear ? 0.55 : 0.92;
    clusterLayout(jx, jz, { n: isNear ? 2 : 3, size: 3.0, seed: Math.abs(Math.round(jx * 17 + jz * 31)) + 1 }).forEach((c, idx) => {
      if (streamDist(c.x, c.z) < 2.8 || trailLine.dist(c.x, c.z) < 2.4 || Math.hypot(c.x - 1.2, c.z - 5.8) < 5.2) return;
      const [pts, paint] = makeFlowers(c.scale * sc, idx % 2 ? C.gold : C.poppy, idx % 2 ? C.cream : C.gold);
      const h = H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.16, sway: 0.55 });
      if (isExtremeFg) backdropPopups.push(h);
      else registerDomino(h, c.x, c.z);
    });
  }
}

// ---- 5. Smooth C2-Spline 3D Paper Airplane + Z-Axis Birds + Paper Boat ----
const D = P2.draw2;
const planeGroup = new H.THREE.Group();
const wingPaint = (col, stripeCol) => (P) => { P.fill(col); P.felt(0.32); P.innerShade(stripeCol, { alpha: 0.25, blurPx: 5 }); };
const makeWingMesh = (sign, col) => {
  const pts = sign > 0 ? [[0, 0], [0.78, 0.10], [0, 1.85]] : [[0, 0], [0, 1.85], [-0.78, 0.10]];
  const m = makeCard(pts, {
    paper: H.paper, thickness: 0.03, edgeWidth: 0.035, edgeColor: '#5c3618',
    seed: sign > 0 ? 611 : 612, back: 'mirror', folds: [sign > 0 ? 'left' : 'right'],
    paint: wingPaint(col, '#b87a14'),
  });
  const piv = new H.THREE.Group();
  m.rotation.x = Math.PI / 2; m.position.z = -0.90;
  piv.rotation.z = sign * 0.36; piv.add(m);
  return piv;
};
const keelMesh = makeCard([[0, 0], [0.30, 0.20], [0, 1.75]], {
  paper: H.paper, thickness: 0.025, edgeWidth: 0.03, edgeColor: '#5c3618',
  seed: 613, back: 'mirror', folds: ['left'], paint: wingPaint('#d99622', '#8c580c'),
});
keelMesh.rotation.y = Math.PI / 2; keelMesh.rotation.x = Math.PI / 2; keelMesh.position.z = -0.90;
planeGroup.add(makeWingMesh(1, '#f9cf58'), makeWingMesh(-1, '#f2be40'), keelMesh);
H.scene.add(planeGroup);

const zBirds = [];
for (let i = 0; i < 6; i++) {
  const bg = new H.THREE.Group();
  const wings = [-1, 1].map((sg) => {
    const wPts = sg > 0 ? [[0, 0], [0.62, 0.14], [0, 0.56]] : [[0, 0], [0, 0.56], [-0.62, 0.14]];
    const wm = makeCard(wPts, {
      paper: H.paper, thickness: 0.025, edgeWidth: 0.025, seed: 800 + i * 2 + (sg > 0 ? 1 : 0),
      back: 'mirror', folds: [], paint: (P) => { P.fill(i % 2 ? '#fffdf7' : '#f7efe0'); P.felt(0.28); },
    });
    wm.rotation.x = Math.PI / 2; wm.position.z = -0.28;
    const wp = new H.THREE.Group(); wp.add(wm); bg.add(wp);
    return wp;
  });
  H.scene.add(bg);
  zBirds.push({ group: bg, wings, tStart: 2.80 + i * 0.28, ox: -5.5 + (i % 3) * 2.0 - i * 0.4, oy: 4.2 + (i % 2) * 0.45 + i * 0.12, phase: i * 1.3 });
}

const boatPiece = P2.drawnPiece((gg, ink) => {
  gg.fillStyle = ink('#e86834'); D.poly(gg, [[-1.15, 0.40], [1.15, 0.40], [0.75, 0], [-0.75, 0]]);
  gg.fillStyle = ink(C.cream); D.poly(gg, [[0, 0.38], [-0.55, 0.38], [0, 1.22]]);
  gg.fillStyle = ink('#f5e6c4'); D.poly(gg, [[0, 0.38], [0.58, 0.38], [0, 1.08]]);
}, { w: 2.4, h: 1.32, name: 'paper boat' });
const boatGroup = new H.THREE.Group();
boatGroup.add(makeCard(boatPiece[0], { paper: H.paper, seed: 601, paint: boatPiece[1], folds: ['bottom'], pxPerUnit: 100 }));
H.scene.add(boatGroup);

// ---- 6. Build Validated Actors from `timeline_act1.js` (Physically guarantees ZERO hands-in-pocket running!) ----
const { sisSched, broSched } = buildValidatedSchedules(43.0);
const sisterRoute = TRAIL_CTRL.map(([x, z]) => [x, z - 0.26]);
const brotherRoute = TRAIL_CTRL.map(([x, z]) => [x, z + 0.26]);

const PPU_S = 749 / 4.55, PPU_B = 705 / 4.05;
const sisterActor = createPuppetActor(H, {
  ppu: PPU_S,
  poses: {
    stand:  { img: sisStand,  spineX: 136 },
    pass:   { img: sisPass,   spineX: 138 },
    stroll: { img: sisStroll, spineX: 136 },
    run:    { img: sisRun,    spineX: 198 },
    wait:   { img: sisWait,   spineX: 134 },
  },
  routePts: sisterRoute,
  schedule: sisSched,
  shadowW: 1.40,
  shadowD: 0.65,
  seed: 301,
});

const brotherActor = createPuppetActor(H, {
  ppu: PPU_B,
  poses: {
    aim:        { img: broCoolAim,    spineX: 138 },
    flick:      { img: broCoolFlick,  spineX: 120 },
    pass:       { img: broCoolPass,   spineX: 121 },
    stroll:     { img: broCoolStroll, spineX: 134 },
    swing_run:  { img: broSwingRun,   spineX: 205 },
    swing_pass: { img: broSwingPass,  spineX: 132 },
  },
  routePts: brotherRoute,
  schedule: broSched,
  shadowW: 1.28,
  shadowD: 0.60,
  seed: 401,
});

// ---- 7. Living Paper World & Step Loop ----
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 88, wind: [0.95, 0.25] });
life.fallers({ count: 38, cut: 'leaf', colors: ['#7ea34e', '#9ec062', '#e8c44a', C.poppy], size: [0.15, 0.24], fall: [0.5, 0.85], sway: 0.72 });
life.motes({ count: 40, colors: ['#fff7c8', '#ffe596'], size: [0.032, 0.055], speed: [0.18, 0.36], height: [0.4, 3.0], rise: 0.06, glow: 1.1 });

const openInitial = () => {
  backdropPopups.forEach((h) => H.fold(h, true, 0));
  H.fold(sisterActor.popup, true, 0);
  H.fold(brotherActor.popup, true, 0);
  for (const d of dominoPieces) {
    if (d.x < -3.0) { d.triggered = true; H.fold(d.handle, true, 0); }
    else d.triggered = false;
  }
};

let bridgeOpened = false;
let curPlaneXYZ = [-11.3, 3.65, 3.7];
H.cue(0.02, openInitial);

H.onRestart(() => {
  life.reset(H.target);
  sisterActor.reset();
  brotherActor.reset();
  bridgeOpened = false;
  for (const d of dominoPieces) d.triggered = false;
});

H.onStep((t, dt) => {
  life.update(dt, H.target);
  for (const w of pinwheelHeads) w.rotation.z = -t * 2.4;

  const sisState = sisterActor.update(t, dt);
  const broState = brotherActor.update(t, dt);

  // Smooth C2 Catmull-Rom 3D Paper Airplane Curve (gentle +Z lift -> smooth sweep over bridge -> -Z valley, ZERO sharp corners!)
  if (t < 0.55) {
    planeGroup.visible = false;
    curPlaneXYZ = [-12.2, 4.20, 3.5];
  } else {
    planeGroup.visible = true;
    const dtThrow = t - 0.55;
    const [px, py, pz] = evalPlaneSmooth(dtThrow);
    const [px2, py2, pz2] = evalPlaneSmooth(dtThrow + 0.06);
    curPlaneXYZ = [px, py, pz];
    const vx = px2 - px, vy = py2 - py, vz = pz2 - pz;
    const yaw = Math.atan2(vx, vz);
    const pitch = -Math.atan2(vy, Math.max(1e-4, Math.hypot(vx, vz)));
    // Gentle smooth bank proportional to lateral Z curvature (max ~14 deg, zero abrupt roll!)
    const bank = -0.24 * Math.sin(Math.min(1, dtThrow / 4.2) * Math.PI);
    planeGroup.position.set(px, py, pz);
    planeGroup.rotation.order = 'YXZ';
    planeGroup.rotation.set(pitch, yaw, bank);
  }

  for (const b of zBirds) {
    const bt = t - b.tStart;
    if (bt < 0 || bt > 8.0) { b.group.visible = false; continue; }
    b.group.visible = true;
    const u = bt / 8.0;
    const bx = b.ox + u * 26.0, bz = 12.5 - u * 36.5, by = b.oy + u * 4.2 + Math.sin(u * Math.PI) * 0.7;
    const flap = Math.sin(t * 14.0 + b.phase) * 0.55;
    b.wings[0].rotation.z = -flap - 0.15; b.wings[1].rotation.z = flap + 0.15;
    b.group.position.set(bx, by, bz);
    b.group.rotation.order = 'YXZ';
    b.group.rotation.set(-0.08, Math.atan2(26.0, -36.5), -0.16);
  }

  const leadX = Math.max(t >= 0.55 ? curPlaneXYZ[0] + 3.0 : -3.0, sisState.x + 8.5);
  let startsThisFrame = 0;
  for (const d of dominoPieces) {
    if (!d.triggered && startsThisFrame < 5 && d.x <= leadX) {
      d.triggered = true; startsThisFrame++;
      H.fold(d.handle, true, (startsThisFrame - 1) * 0.045);
    }
  }
  if (!bridgeOpened && leadX >= BRIDGE.x - 4.8) { bridgeOpened = true; H.fold(bridgePopup, true, 0); }

  const bz = -10.8 + t * 1.55;
  boatGroup.position.set(streamX(bz), 0.06 + Math.sin(t * 3.0) * 0.03, bz);
  boatGroup.rotation.set(0.04 * Math.sin(t * 2.4), 0.12, 0.05 * Math.cos(t * 2.1));
});

// ---- 8. One-Take Continuous Catmull-Rom Camera Trajectory (`CUTS = []`, 10.8s ending on serene empty-bridge hold!) ----
const CUTS = [];
const CAM_KNOTS = [
  { tgt: [-9.8, 2.55, 3.2], dist: 22.0, pitchDeg: 17.2, azim:  0.050, focusBand: 0.52, maxBlur: 8.5 },
  { tgt: [-9.8, 2.55, 3.2], dist: 22.0, pitchDeg: 17.2, azim:  0.050, focusBand: 0.52, maxBlur: 8.5 }, // t = 0.00s: opening throw
  { tgt: [-2.4, 3.30, 2.0], dist: 35.5, pitchDeg: 16.2, azim:  0.025, focusBand: 0.70, maxBlur: 7.2 }, // t = 2.70s: wide simultaneous chase
  { tgt: [ 4.8, 3.55, 1.0], dist: 37.5, pitchDeg: 16.2, azim:  0.005, focusBand: 0.74, maxBlur: 7.0 }, // t = 5.40s: bridge reunion
  { tgt: [ 7.6, 3.45, 0.7], dist: 34.0, pitchDeg: 16.6, azim: -0.010, focusBand: 0.70, maxBlur: 7.2 }, // t = 8.10s: side-by-side run off bridge
  { tgt: [ 7.4, 3.55, 0.8], dist: 34.8, pitchDeg: 16.5, azim: -0.010, focusBand: 0.72, maxBlur: 7.0 }, // t = 10.80s: poetic empty-bridge wind hold!
  { tgt: [ 7.4, 3.55, 0.8], dist: 34.8, pitchDeg: 16.5, azim: -0.010, focusBand: 0.72, maxBlur: 7.0 },
];
const cr1 = (p0, p1, p2, p3, f) => {
  const f2 = f * f, f3 = f2 * f;
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3);
};

const evalShotCam = (t) => {
  const segs = CAM_KNOTS.length - 3; // 5 uniform segments of 2.88s each
  const scaled = Math.max(0, Math.min(segs - 1e-6, (t / DURATION) * segs));
  const idx = Math.floor(scaled);
  const f = scaled - idx;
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
    tgt, yaw: azim, dist, pitchDeg, focusBand, focusZ: tgt[2], maxBlur,
    pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.16 }),
  };
};

const cont = checkContinuity(evalShotCam, { duration: DURATION, fps: 30, cuts: CUTS });
if (!cont.ok) console.warn('Camera continuity issues:', cont.issues);

let freeCamOverride = null;
window.__act1Debug = {
  sisterActor,
  brotherActor,
  cameraContinuity: cont,
  getPlaneXYZ: () => curPlaneXYZ,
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
  poemCtrl.update(t, c.tgt[0]);
});

H.setMusicRenderer((sec, sr, from) => renderSunnyScore(sec, sr, from));
H.start();

window.__studio = mountStudioHUD({
  poemCtrl,
  evalShotCam,
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
  getActorsTelemetry: () => {
    const s = sisterActor.getState(), b = brotherActor.getState();
    return {
      sister: { action: s.actionName, pose: s.curUpper, x: +s.x.toFixed(1), z: +s.z.toFixed(1), footX: +s.stanceFootX.toFixed(2) },
      brother: { action: b.actionName, pose: b.curUpper, speed: +b.speed.toFixed(1), x: +b.x.toFixed(1), z: +b.z.toFixed(1), footX: +b.stanceFootX.toFixed(2) },
      plane: curPlaneXYZ.map((v) => +v.toFixed(1)),
    };
  },
});
