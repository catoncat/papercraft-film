// papercraft_film / seasons / act1_spring.js
// Act 1 · Spring | Unbroken Arch Stream, Elevated Plank Footing, Forward Throw, 3D Bokeh Foreground & Z-Axis Cloud Boat/Butterflies
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { paperMaterial, makeCard, layeredCard, imageCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FILM_CONFIG } from './film_config.js';

export const ACT1_DURATION = 6.80;

const C = {
  ground: '#dfe4bc', washA: '#ced89c', washB: '#dfe5b6', washC: '#c3d18d', washSun: '#f2eab9', path: '#f8efd3',
  streamRim: '#faf2dd', streamShall: '#9ad0cc', streamDeep: '#5eaab0', streamPetal: '#f5b8c6',
  hillFar: '#6d8350', hillMid: '#869c5d', hillNear: '#a5b86d',
  treeA: '#5c7a42', treeB: '#738f4d', treeC: '#89a357', trunk: '#784e2f',
  poppy: '#e86834', gold: '#f4c438', cream: '#faf2dd', wood: '#b57840', woodDark: '#7d4d25',
};

// Golden-ratio left-third Moon Bridge (`x = -3.05`) -> Brother's rightward throw flies 100% forward-right into the sky poem!
const BRIDGE = { x: -3.05, z: 0.70, span: 12.0, width: 3.50, crownH: 1.85 };
const streamX = (z) => BRIDGE.x - (z - BRIDGE.z) * 0.24 + Math.sin((z - BRIDGE.z) * 0.16) * 0.95;
const streamDist = (x, z) => Math.abs(x - streamX(z)) * 0.94;
// Bank paths stop cleanly AT the left & right bridge ramps so dirt NEVER paints across the river under the bridge arch!
const LEFT_BANK_PATH = [[-25.0, 2.5], [-16.0, 1.5], [-9.05, 0.72]];
const RIGHT_BANK_PATH = [[2.95, 0.68], [12.5, -0.1], [25.0, -1.5]];

export const ACT1_SPRING_BEATS = [
  { id: 'B1', actLabel: '第一幕 · 春', t0: 0.00, t1: 1.15, sisPose: 'stand', broPose: 'aim',   title: '弯月拱桥迎风 · 轻举纸飞机', sisAct: '侧望弟弟纸飞机', broAct: '迎风举起纸飞机' },
  { id: 'B2', actLabel: '第一幕 · 春', t0: 1.15, t1: 2.80, sisPose: 'watch', broPose: 'throw', title: '向前振腕放飞 · 纸飞机掠空写诗', sisAct: '向右上惊喜追看', broAct: '扬手放飞纸飞机' },
  { id: 'B3', actLabel: '第一幕 · 春', t0: 2.80, t1: 4.85, sisPose: 'wave',  broPose: 'pass',  title: '纸飞机拂出诗行 · 姐向右上挥手', sisAct: '向右上方挥手相送', broAct: '插兜耍酷远眺' },
  { id: 'B4', actLabel: '第一幕 · 春', t0: 4.85, t1: 6.80, sisPose: 'wait',  broPose: 'pass',  title: '并肩向右远眺 · 目送飞机入夏云', sisAct: '向右温柔目送', broAct: '并肩望机远行' },
];

const CAM_KEYS = [
  { t: 0.00, tgt: [-0.45, 3.66, 0.70], dist: 28.4, pitchDeg: 15.8, azim:  0.018, focusBand: 0.62, maxBlur: 7.8 },
  { t: 2.20, tgt: [ 0.45, 3.80, 0.70], dist: 27.0, pitchDeg: 15.2, azim:  0.006, focusBand: 0.65, maxBlur: 7.4 },
  { t: 4.65, tgt: [ 1.35, 3.76, 0.70], dist: 26.8, pitchDeg: 14.8, azim: -0.004, focusBand: 0.66, maxBlur: 7.2 },
  { t: 6.80, tgt: [ 3.20, 3.70, 0.70], dist: 28.2, pitchDeg: 14.2, azim: -0.010, focusBand: 0.64, maxBlur: 7.4 },
];

function buildHighArchMoonBridge(H) {
  const { THREE, paper } = H, g = new THREE.Group();
  const hs = BRIDGE.span / 2, hw = BRIDGE.width / 2, Hc = BRIDGE.crownH;
  const deckY = (u) => Math.max(0, Hc * (1 - (u / hs) * (u / hs)));
  const slopeAt = (u) => (-2 * Hc * u) / (hs * hs);
  const archW = hs * 0.62, archH = Hc * 0.74;

  const vaultPts = [[-hs * 1.02, 0], [-archW, 0]];
  for (let i = 1; i < 24; i++) { const a = Math.PI - (Math.PI * i) / 24; vaultPts.push([Math.cos(a) * archW, Math.sin(a) * archH]); }
  vaultPts.push([archW, 0], [hs * 1.02, 0]);
  for (let i = 32; i >= 0; i--) { const u = -hs * 1.02 + (2 * hs * 1.02 * i) / 32; vaultPts.push([u, deckY(u) + 0.02]); }
  const vaultGeo = new THREE.ExtrudeGeometry(new THREE.Shape(vaultPts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: BRIDGE.width, bevelEnabled: false, curveSegments: 1 });
  vaultGeo.translate(0, 0, -hw);
  const vaultMap = paper.map.clone(); vaultMap.repeat.set(3, 3); vaultMap.needsUpdate = true;
  const vaultMesh = new THREE.Mesh(vaultGeo, paperMaterial({ color: C.woodDark, map: vaultMap }));
  vaultMesh.castShadow = vaultMesh.receiveShadow = true; g.add(vaultMesh);

  const nPlanks = 21, segSpan = BRIDGE.span / nPlanks;
  for (let i = 0; i < nPlanks; i++) {
    const u = -hs + (i + 0.5) * segSpan, y = deckY(u), ang = Math.atan(slopeAt(u));
    const pHalf = ((segSpan / Math.cos(ang)) * 1.06) * 0.5;
    const col = i % 2 === 0 ? C.wood : P2.shade(C.wood, -0.07);
    const card = makeCard([[-pHalf, -hw], [pHalf, -hw], [pHalf, hw], [-pHalf, hw]], {
      paper, thickness: 0.065, edgeWidth: 0.038, seed: 210 + i, back: 'kraft', folds: [],
      paint: (P) => { P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.10), 0.4); P.felt(0.45); P.innerShade(C.woodDark, { alpha: 0.20, blurPx: 5 }); },
    });
    card.rotation.x = -Math.PI / 2;
    const piv = new THREE.Group(); piv.position.set(u, y + 0.048, 0); piv.rotation.z = ang; piv.add(card); g.add(piv);
  }

  // Low `0.32m` curb so Sister & Brother's full shoes and wooden plank deck are 100% unobstructed!
  const railH = 0.32;
  for (const [sg, zSign] of [[1, 1], [-1, -1]]) {
    const pts = [[-hs * 1.04, 0], [-archW, 0]];
    for (let i = 1; i < 24; i++) { const a = Math.PI - (Math.PI * i) / 24; pts.push([Math.cos(a) * archW, Math.sin(a) * archH]); }
    pts.push([archW, 0], [hs * 1.04, 0]);
    for (let i = 32; i >= 0; i--) { const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32; pts.push([u, deckY(u) + railH * (Math.abs(u) > hs ? 0.80 : 1)]); }
    const sideCard = makeCard(pts, {
      paper, thickness: 0.075, edgeWidth: 0.05, seed: sg > 0 ? 241 : 242, back: 'mirror', folds: ['bottom'],
      paint: (P) => {
        P.gradient(P2.shade(C.wood, 0.10), P2.shade(C.wood, -0.15), 0.5); P.felt(0.45);
        P.layer((gg) => {
          gg.beginPath();
          for (let i = 0; i <= 32; i++) { const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32; (i ? gg.lineTo : gg.moveTo).call(gg, u * P.U, (deckY(u) + railH - 0.10) * P.U); }
          for (let i = 32; i >= 0; i--) { const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32; gg.lineTo(u * P.U, (deckY(u) + railH + 0.02) * P.U); }
          gg.closePath(); gg.fill();
        }, P2.shade(C.wood, 0.18), { lip: 0.75, shadow: 0.7 });
        P.layer((gg) => {
          gg.beginPath();
          for (let i = 0; i <= 24; i++) { const a = Math.PI - (Math.PI * i) / 24; (i ? gg.lineTo : gg.moveTo).call(gg, Math.cos(a) * archW * P.U, Math.sin(a) * archH * P.U); }
          for (let i = 24; i >= 0; i--) { const a = Math.PI - (Math.PI * i) / 24; gg.lineTo(Math.cos(a) * (archW + 0.26) * P.U, Math.sin(a) * (archH + 0.22) * P.U); }
          gg.closePath(); gg.fill();
        }, '#ead6b3', { lip: 0.65, shadow: 0.55 });
        P.innerShade('#5e3818', { alpha: 0.24, blurPx: 8 });
      },
    });
    sideCard.position.set(0, 0, zSign * (hw + 0.038)); g.add(sideCard);
    for (const postU of [-hs * 0.96, -hs * 0.48, 0, hs * 0.48, hs * 0.96]) {
      const post = makeCard(P2.shape.roundedRect(0.20, railH + 0.20, 0.04), {
        paper, thickness: 0.065, edgeWidth: 0.04, seed: 260, back: 'mirror', folds: ['bottom'],
        paint: (P) => { P.fill(P2.shade(C.wood, 0.15)); P.felt(0.38); },
      });
      post.position.set(postU, deckY(postU), zSign * (hw + 0.06)); g.add(post);
    }
  }
  return { group: g, deckY };
}

function makeOrigamiBoat(H, col = '#fffdf7', sailCol = '#fce8ee', sc = 0.54) {
  const { THREE, paper } = H, g = new THREE.Group();
  const hullPts = [[-0.85 * sc, 0.28 * sc], [-0.52 * sc, 0], [0.52 * sc, 0], [0.85 * sc, 0.28 * sc]];
  for (const zOff of [-0.14 * sc, 0.14 * sc]) {
    const h = makeCard(hullPts, { paper, thickness: 0.02, edgeWidth: 0.025, seed: 511, back: 'mirror', folds: ['bottom'], paint: (P) => { P.fill(col); P.felt(0.26); } });
    h.position.z = zOff; h.rotation.x = zOff > 0 ? 0.22 : -0.22; g.add(h);
  }
  g.add(makeCard([[-0.38 * sc, 0.12 * sc], [0.38 * sc, 0.12 * sc], [0, 0.68 * sc]], {
    paper, thickness: 0.02, edgeWidth: 0.025, seed: 512, back: 'mirror', folds: ['bottom'], paint: (P) => { P.fill(sailCol); P.felt(0.26); },
  }));
  return g;
}

export async function buildAct1(H, core, offsetX = 0) {
  const V = '?v=49';
  const [
    sisStand, sisWatch, sisWave, sisWait, broAim, broFlick, broThrow, broPass,
    imgTulipTree, imgMagnoliaTree, imgCloudBoat,
  ] = await Promise.all([
    core.loadImage(`./assets/poses/sis_quiet_stand.png${V}`),
    core.loadImage(`./assets/poses/sis_watch.png${V}`),
    core.loadImage(`./assets/poses/sis_wave.png${V}`),
    core.loadImage(`./assets/poses/sis_quiet_wait.png${V}`),
    core.loadImage(`./assets/poses/bro_cool_aim.png${V}`),
    core.loadImage(`./assets/poses/bro_cool_flick.png${V}`),
    core.loadImage(`./assets/poses/bro_throw.png${V}`),
    core.loadImage(`./assets/poses/bro_cool_pass.png${V}`),
    core.loadImage(`./assets/props/spring_tulip_tree.png${V}`),
    core.loadImage(`./assets/props/spring_magnolia_tree.png${V}`),
    core.loadImage(`./assets/props/spring_cloud_sailboat.png${V}`),
  ]);

  const group = new H.THREE.Group(); group.name = 'act1_spring'; group.position.x = offsetX; H.scene.add(group);
  const popups = [];
  const addPop = (h, noSquash = false) => { if (noSquash) h.noFoldSquash = true; group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(2026);
  const leftPath = P2.pathLine(LEFT_BANK_PATH), rightPath = P2.pathLine(RIGHT_BANK_PATH);

  // Draw bank paths FIRST, then paint the continuous unbroken turquoise sakura stream ON TOP straight through the bridge arch!
  const sheet = core.createSeasonGround(H, { baseColor: C.ground, seed: 2026, deckleLeft: false, liftY: 0 }, ({ g, ppu, X, Z, washes, torn, bandOf, line, drifts }) => {
    washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
    for (const [px, pz, rx, rz] of [[-16, -4, 9, 5], [-5, 6, 8.5, 4.5], [13, -7, 9.5, 5], [-10, -15, 10, 5], [19, -2, 8.5, 4.5]]) {
      torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 6, depth: 0.15, wobble: 0.08, n: 64 }), P2.rgba(C.washSun, 0.56), 'rgba(252,246,226,0.22)');
    }
    for (const pl of [leftPath, rightPath]) {
      torn(bandOf(pl.pts, 1.62), C.path);
      line(pl.pts, 1.34, P2.rgba('#fff9ea', 0.58));
    }
    const streamPts = [];
    for (let z = -54; z <= 27; z += 1.2) streamPts.push([streamX(z), z]);
    torn(bandOf(streamPts, (u) => 3.10 + Math.sin(u * 14) * 0.25), C.streamRim, 'rgba(255,250,238,0.85)');
    torn(bandOf(streamPts, (u) => 2.55 + Math.sin(u * 14) * 0.22), C.streamShall, 'rgba(240,252,250,0.68)');
    torn(bandOf(streamPts, (u) => 1.48 + Math.cos(u * 11) * 0.18), P2.rgba(C.streamDeep, 0.74), 'rgba(225,248,248,0.45)');
    for (const off of [-0.95, 0.0, 0.95]) {
      line(streamPts.map(([sx, sz]) => [sx + off + Math.sin(sz * 0.5 + off * 2) * 0.18, sz]), 0.12, 'rgba(250,255,254,0.68)');
    }
    for (let k = 0; k < 80; k++) {
      const sz = -48 + rnd() * 72, side = rnd() < 0.5 ? -1 : 1, sx = streamX(sz) + side * (2.30 + rnd() * 0.75);
      g.fillStyle = k % 3 === 0 ? '#d8ceb4' : k % 3 === 1 ? '#c4bca2' : '#ebe3cc';
      g.beginPath(); g.ellipse(X(sx), Z(sz), (0.14 + rnd() * 0.15) * ppu, (0.10 + rnd() * 0.10) * ppu, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 150; k++) {
      const sz = -48 + rnd() * 72, sx = streamX(sz) + (rnd() - 0.5) * 3.6, cx = X(sx), cz = Z(sz), pr = (0.13 + rnd() * 0.13) * ppu;
      g.fillStyle = k % 3 === 0 ? C.streamPetal : k % 3 === 1 ? '#fad2dc' : '#fff8f9';
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2 + rnd() * 0.5; g.beginPath(); g.ellipse(cx + Math.cos(a) * pr * 0.65, cz + Math.sin(a) * pr * 0.65, pr * 0.55, pr * 0.36, a, 0, Math.PI * 2); g.fill(); }
    }
    drifts((x, y) => {
      if (rnd() < 0.72) { g.strokeStyle = P2.rgba('#768d4c', 0.68); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke(); }
      else { g.fillStyle = rnd() < 0.45 ? C.poppy : rnd() < 0.78 ? C.gold : C.cream; g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill(); }
    });
  });
  group.add(sheet);

  const floatingBlossoms = Array.from({ length: 12 }, (_, i) => {
    const bPts = P2.shape.radial(rnd, { cx: 0, cy: 0, rx: 0.22 + (i % 3) * 0.05, ry: 0.22 + (i % 3) * 0.05, lobes: 5, depth: 0.32, n: 40 });
    const bCard = makeCard(bPts, { paper: H.paper, thickness: 0.015, edgeWidth: 0, seed: 540 + i, back: 'mirror', folds: [], paint: (P) => { P.fill(i % 2 ? '#ffd6e2' : '#fff7f9'); P.felt(0.2); } });
    bCard.rotation.x = -Math.PI / 2; group.add(bCard);
    return { mesh: bCard, phase: i / 12, lat: ((i % 5) - 2) * 0.42 };
  });
  const streamBoats = [
    { mesh: makeOrigamiBoat(H, '#fffdf8', '#ffd8e4', 0.60), z0: -6.8, spd: 1.55, lat: -0.32, ph: 0.2 },
    { mesh: makeOrigamiBoat(H, '#fff9eb', '#fffdf8', 0.52), z0:  0.8, spd: 1.48, lat:  0.34, ph: 1.8 },
    { mesh: makeOrigamiBoat(H, '#fffdf8', '#cdeff0', 0.56), z0: -12.4, spd: 1.58, lat: 0.02, ph: 3.3 },
  ];
  for (const b of streamBoats) group.add(b.mesh);

  const moonBridge = buildHighArchMoonBridge(H);
  addPop(H.popup(null, null, { node: moonBridge.group, height: 2.5, x: BRIDGE.x, z: BRIDGE.z, yaw: 0, level: true }), true);

  // IMPORTANT: `H.popup` sets `h.group.position.y = 0.02`, and `h.reset(1)` on restart resets `h.group`!
  // Put the exact plank-top elevation `plankTopY` ON `actorRoot.position.y` so feet NEVER sink into planks even after `restart()`!
  const makeBridgeActor = (uLocal, zOff, cardH, poseSpecs, seedBase) => {
    const actorRoot = new H.THREE.Group(), actorPivot = new H.THREE.Group();
    const sh = core.makeGroundShadowMesh(H.THREE, 1.30, 0.54, 0.88);
    sh.position.set(0, 0.008, 0.02);
    actorRoot.add(sh, actorPivot);
    const meshes = {};
    let idx = 0;
    for (const [k, spec] of Object.entries(poseSpecs)) {
      const m = imageCard(spec.img, {
        height: cardH, paper: H.paper, thickness: 0.075, rim: 0, contact: 0.12, tooth: 0.34,
        back: 'kraft', flipX: !!spec.flipX, maxPx: 1200, seed: seedBase + idx++,
      });
      m.visible = idx === 1; actorPivot.add(m); meshes[k] = m;
    }
    const wx = BRIDGE.x + uLocal, wz = BRIDGE.z + zOff;
    // Exact plank top is `deckY + 0.048 + 0.033 + slopeStep` -> `deckY + 0.092` minus hinge `0.02` = `deckY + 0.088`!
    const wy = moonBridge.deckY(uLocal) + 0.088;
    actorRoot.position.y = wy;
    const pop = addPop(H.popup(null, null, { node: actorRoot, height: cardH, x: wx, z: wz, yaw: 0, level: true, sway: 0 }), true);
    return { pop, pivot: actorPivot, meshes, wx, wy: wy + 0.02, wz, setPose: (p) => { for (const [k, m] of Object.entries(meshes)) m.visible = (k === p); } };
  };

  const sisterOnBridge = makeBridgeActor(-0.78, -0.14, 4.48, {
    stand: { img: sisStand, flipX: false }, watch: { img: sisWatch, flipX: false },
    wave:  { img: sisWave,  flipX: true },  wait:  { img: sisWait,  flipX: true },
  }, 301);
  const brotherOnBridge = makeBridgeActor(0.72, 0.18, 3.96, {
    aim: { img: broAim, flipX: false }, flick: { img: broFlick, flipX: false },
    throw: { img: broThrow, flipX: false }, pass: { img: broPass, flipX: false },
  }, 401);

  const paintHill = (col, dotCol) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.35); P.felt(0.42);
    P.layer((g) => { g.fillStyle = P2.mix(col, '#f8f0cb', 0.38); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f8f0cb', 0.38), { lip: 0.8, shadow: 0.7 });
    P.marks('dot', { color: dotCol, alpha: 0.8, size: 0.045, density: 0.5 });
    P.innerShade(P2.shade(col, -0.48), { alpha: 0.3, blurPx: 8 });
  };
  for (const [hx, hz, hw, hh, hc] of [
    [-24, -31, 24, 4.3, C.hillFar], [0, -32, 26, 3.5, C.hillFar], [22, -30, 24, 4.1, C.hillFar],
    [-18, -22, 19, 3.6, C.hillMid], [4, -23, 20, 3.0, C.hillMid], [21, -21, 19, 3.6, C.hillMid],
    [-13, -15.5, 14, 2.9, C.hillNear], [14, -16, 15, 3.1, C.hillNear],
  ]) {
    const layers = [0, 1, 2].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
      paint: paintHill(P2.shade(hc, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream), z: k * 0.55,
    }));
    addPop(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz, level: true }));
  }

  const paintTree = (col) => (P) => {
    const { box } = P; P.fill(P2.shade(col, -0.14)); P.felt(0.45);
    P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.08, 0, box.w * 0.16, box.h * 0.34); }, C.trunk, { shadow: 0.8, lip: 0.6 });
    P.layer((g) => { g.fillStyle = col; g.beginPath(); g.arc(0, box.h * 0.63, box.w * 0.42, 0, Math.PI * 2); g.fill(); }, col, { shadow: 1, lip: 1 });
    P.marks('leaf', { color: P2.mix(col, '#f7eca8', 0.42), alpha: 0.72, size: 0.11, density: 0.85, region: { ...box, y0: box.h * 0.28 } });
  };
  for (const [tx, tz, th, tc] of [[-18, -7.2, 4.2, C.treeA], [-13.2, -8.8, 4.3, C.treeB], [10.8, -8.6, 4.1, C.treeC], [18.2, -8.4, 4.2, C.treeB]]) {
    if (streamDist(tx, tz) < 3.6) continue;
    const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.38, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
    addPop(H.popup(pts, paintTree(tc), { x: tx, z: tz, cross: false, sway: 0.28 }));
  }
  for (const [idx, [fx, fz, fh, kind]] of [[-16.2, -11.8, 7.2, 'mag'], [-10.8, -13.0, 7.3, 'tulip'], [8.6, -12.0, 7.3, 'tulip'], [16.2, -13.2, 7.2, 'mag']].entries()) {
    const img = kind === 'tulip' ? imgTulipTree : imgMagnoliaTree;
    const wrap = new H.THREE.Group();
    const sh = core.makeGroundShadowMesh(H.THREE, 2.5, 0.95, 0.78); sh.position.y = 0.01;
    const card = imageCard(img, { height: fh, paper: H.paper, thickness: 0.08, back: 'kraft', backColor: '#ebd9b8', cross: false, flipX: idx % 2 === 1, contact: 0.14, tooth: 0.34, rim: 0, maxPx: 1280 });
    card.position.y = -0.16; wrap.add(sh, card);
    addPop(H.popup(null, null, { node: wrap, height: fh, x: fx, z: fz, yaw: (idx % 2 ? -0.08 : 0.08), sway: 0.22 }));
  }

  for (let gx = -17; gx <= 18; gx += 6.5) {
    for (const gz of [-5.2, 5.4]) {
      const jx = gx + (rnd() - 0.5) * 1.6, jz = gz + (rnd() - 0.5) * 0.8;
      if (streamDist(jx, jz) < 3.6 || (Math.abs(jx - BRIDGE.x) < 7.0 && Math.abs(jz - BRIDGE.z) < 3.8)) continue;
      const sc = jz > 3.0 ? 0.54 : 0.80;
      clusterLayout(jx, jz, { n: 2, size: 2.5, seed: Math.abs(Math.round(jx * 17 + jz * 31)) + 1 }).forEach((c, idx) => {
        if (streamDist(c.x, c.z) < 3.2) return;
        const pts = P2.roughen(P2.shape.mound(rnd, { w: 2.8 * c.scale * sc, h: 2.0 * c.scale * sc, lobes: 7, depth: 0.2 }), rnd);
        const c1 = idx % 2 ? C.gold : C.poppy, c2 = idx % 2 ? C.cream : C.gold;
        addPop(H.popup(pts, (P) => {
          const { box } = P; P.gradient('#6c8849', '#516934', 0.2); P.felt(0.42);
          for (const [bx, by, br, col] of [[-0.25, 0.66, 0.18, c1], [0.04, 0.76, 0.21, c2], [0.28, 0.62, 0.17, C.cream]]) {
            P.layer((gg) => { gg.fillStyle = col; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; gg.beginPath(); gg.ellipse(bx * box.w + Math.cos(a) * br * box.w * 0.4, by * box.h + Math.sin(a) * br * box.w * 0.36, br * box.w * 0.5, br * box.w * 0.38, a, 0, Math.PI * 2); gg.fill(); } }, col, { shadow: 1, lip: 1 });
          }
        }, { x: c.x, z: c.z, yaw: c.yaw * 0.16, sway: 0.45 }));
      });
    }
  }

  // NEW 3D FOREGROUND (`z = +7.6`, right inside 26° frustum bottom corners for dreamy Tilt-Shift Bokeh!) + Z-Axis Cloud Sailboat!
  for (const [fgX, fgZ, fgH, flip] of [[-7.1, 7.6, 2.75, false], [6.9, 7.8, 2.65, true]]) {
    const fgWrap = new H.THREE.Group();
    const fgTulip = imageCard(imgTulipTree, { height: fgH, paper: H.paper, thickness: 0.06, back: 'kraft', flipX: flip, contact: 0, tooth: 0.30, rim: 0, maxPx: 640 });
    fgTulip.position.y = -0.35; fgWrap.add(fgTulip);
    addPop(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.12 : 0.12, sway: 0.35, level: true }), true);
  }

  // Mid-sky Cloud Fleet + 1 Near-Foreground Z-Axis Cloud Sailboat sailing from `z = +9.5` INTO the distant valley!
  const cloudFleet = [
    { x0: -12.6, z0: -15.6, z1: -15.6, y0: 2.85, y1: 2.85, h: 3.85, vx: 0.78, ph: 0.0, flipX: false },
    { x0:   6.8, z0: -19.8, z1: -19.8, y0: 3.15, y1: 3.15, h: 3.00, vx: 0.90, ph: 1.7, flipX: true },
    { x0: -10.4, z0:   9.6, z1:  -6.8, y0: 1.85, y1: 3.25, h: 2.35, vx: 1.15, ph: 0.8, flipX: false }, // Z-axis foreground-to-midground!
  ].map((cf) => {
    const card = imageCard(imgCloudBoat, { height: cf.h, paper: H.paper, thickness: 0.07, back: 'kraft', backColor: '#f3e7cf', flipX: cf.flipX, tooth: 0.32, contact: 0, rim: 0, maxPx: 1024 });
    card.position.y = cf.y0;
    const wrap = new H.THREE.Group(); wrap.add(card);
    const pop = addPop(H.popup(null, null, { node: wrap, height: cf.y0 + cf.h, x: cf.x0, z: cf.z0, yaw: 0.02, sway: 0.05, level: true }), true);
    return { ...cf, card, pop };
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 108, wind: [0.92, 0.28] });
  life.fallers({ count: 42, cut: 'petal', colors: ['#f7b7c4', '#f294a8', '#fde3e8', '#fff5f7'], size: [0.14, 0.22], fall: [0.42, 0.74], sway: 0.78 });
  life.motes({ count: 34, colors: ['#fff7c8', '#ffe596'], size: [0.030, 0.052], speed: [0.16, 0.34], height: [0.4, 3.0], rise: 0.06, glow: 1.05 });

  let curBeat = ACT1_SPRING_BEATS[0], curSisPose = 'stand', curBroPose = 'aim';

  const evalCamera = (localT) => {
    const k = core.interpKeyframes(CAM_KEYS, Math.max(0, Math.min(ACT1_DURATION, localT)));
    const wTgt = [k.tgt[0] + offsetX, k.tgt[1], k.tgt[2]];
    return {
      target: wTgt, tgt: wTgt, azim: k.azim, yaw: k.azim, dist: k.dist, pitchDeg: k.pitchDeg, fov: 26,
      focusBand: k.focusBand, focusZ: BRIDGE.z, maxBlur: k.maxBlur,
      pos: polarCameraPos({ target: wTgt, azim: k.azim, pitchDeg: k.pitchDeg, dist: k.dist, time: localT, drift: 0.11 }),
    };
  };

  const update = (localT, dt) => {
    const t = Math.max(0, Math.min(ACT1_DURATION, localT));
    life.update(dt, H.target);
    curBeat = ACT1_SPRING_BEATS.find((b) => t < b.t1) || ACT1_SPRING_BEATS[ACT1_SPRING_BEATS.length - 1];
    curSisPose = curBeat.sisPose;
    // Physically natural throw arc: aim (with gentle wind-up) -> throw immediately at 1.15s -> flick arm-settle (2.18..2.78s) -> pass
    curBroPose = (t >= 2.18 && t < 2.78) ? 'flick' : curBeat.broPose;
    sisterOnBridge.setPose(curSisPose);
    brotherOnBridge.setPose(curBroPose);
    const windUp = t < 1.15 ? Math.max(0, (t - 0.72) / 0.43) : 0;
    const followThru = (t >= 1.15 && t < 2.15) ? Math.exp(-(t - 1.15) * 4.2) : 0;
    const broTilt = windUp * windUp * 0.045 - followThru * 0.058;
    const broStretch = 1 + followThru * 0.022;
    sisterOnBridge.pivot.scale.set(1, 1 + Math.sin(t * 2.05) * 0.0055, 1);
    sisterOnBridge.pivot.rotation.z = Math.sin(t * 1.55) * 0.006;
    brotherOnBridge.pivot.scale.set(1, (1 + Math.sin(t * 2.25 + 1.1) * 0.0055) * broStretch, 1);
    brotherOnBridge.pivot.rotation.z = Math.sin(t * 1.70 + 0.8) * 0.0065 + broTilt;

    const uAct = t / ACT1_DURATION;
    for (const cf of cloudFleet) {
      cf.pop.group.position.x = cf.x0 + t * cf.vx;
      cf.pop.group.position.z = cf.z0 + (cf.z1 - cf.z0) * uAct;
      cf.card.position.y = cf.y0 + (cf.y1 - cf.y0) * uAct + Math.sin(t * 1.25 + cf.ph) * 0.15;
      cf.card.rotation.z = Math.sin(t * 1.35 + cf.ph) * 0.030;
    }
    for (const fb of floatingBlossoms) {
      const cyc = (fb.phase + t * 0.095) % 1, rz = -22.0 + cyc * 36.0;
      fb.mesh.position.set(streamX(rz) + fb.lat + Math.sin(t * 1.8 + fb.phase * 6) * 0.12, 0.042, rz);
      fb.mesh.rotation.z = t * 0.8 + fb.phase * 6.28;
    }
    for (const b of streamBoats) {
      const bz = ((b.z0 + 18.0 + t * b.spd) % 28.0) - 18.0;
      const bx = streamX(bz) + b.lat + Math.sin(t * 1.6 + b.ph) * 0.12, dx = streamX(bz + 0.4) - streamX(bz - 0.4);
      b.mesh.position.set(bx, 0.06 + Math.sin(t * 2.8 + b.ph) * 0.025, bz);
      b.mesh.rotation.set(Math.sin(t * 2.4 + b.ph) * 0.05, Math.atan2(dx, 0.8), Math.cos(t * 2.1 + b.ph) * 0.06);
    }
  };

  const reset = () => { life.reset(H.target); curBeat = ACT1_SPRING_BEATS[0]; curSisPose = 'stand'; curBroPose = 'aim'; update(0, 0); };

  return {
    id: 'spring', offsetX, group, life, popups, mood: core.SEASON_MOODS.spring,
    bgColor: '#dfe4bc', beyondColor: '#dfe4bc', camKeys: CAM_KEYS,
    poemEntry: {
      line1: FILM_CONFIG.poems.spring.line1,
      line2: FILM_CONFIG.poems.spring.line2,
      skyTop: '9.0%',
      skyLeft: '58%', // Starts cleanly to the RIGHT of Brother's hand so a 100% forward throw brushes every character!
      skyColor: '#35200e', skyColor2: '#4d3017',
      skyShadow: '0 1px 10px rgba(252,248,232,0.94), 0 1px 2px rgba(255,252,242,0.98)',
      skyWindow: [1.55, 3.95, 5.65, 6.30],
    },
    beats: ACT1_SPRING_BEATS, evalCamera, update, reset,
    getTelemetry: () => ({
      act: 'spring', slowWalkSec: 0, baseJitterPx: 0,
      bridgeCrownY: +sisterOnBridge.wy.toFixed(2),
      sister: { action: curBeat.sisAct, pose: curSisPose, x: +(sisterOnBridge.wx + offsetX).toFixed(1), y: +sisterOnBridge.wy.toFixed(2), z: +sisterOnBridge.wz.toFixed(1) },
      brother: { action: curBeat.broAct, pose: curBroPose, speed: 0, x: +(brotherOnBridge.wx + offsetX).toFixed(1), y: +brotherOnBridge.wy.toFixed(2), z: +brotherOnBridge.wz.toFixed(1) },
    }),
  };
}
