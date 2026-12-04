// papercraft_film / seasons / act3_autumn.js
// Act 3 · Autumn | Cream-Gold Ginkgo Valley, Patchwork Hot-Air Balloon, Grounded Tree Roots, Z-Axis Geese & Bokeh Foreground (8.20s)
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { evalWorldPlanePos } from './panorama_bridges.js';
import { FILM_CONFIG } from './film_config.js';

export const ACT3_DURATION = 8.20;
const STAND_H = 5.05;
const STANDEE_Z = 1.15;
const LEAF_SHAKE_T = 2.95; // Plane finishes writing sky poem (`19.6s`) -> swoops overhead (`20.15s`) shaking loose golden leaf!
const LEAF_CATCH_T = 3.85; // Brother catches the golden ginkgo leaf cleanly by its stem (`21.05s`)!

const C = {
  sky: '#f7efd9', beyond: '#efe2be',
  ground: '#ead7ab', washA: '#f5ead0', washB: '#e4cc96', washC: '#d8cca0', washD: '#efe0ba',
  path: '#fcf6e6', pathHi: '#fffdf6',
  hillFar: '#b8b69c', hillFarMid: '#c6bc98',
  hillMid: '#d9be82', hillMidLit: '#e3cc92', hillNear: '#d6be80',
  ginkgoA: '#f4d35e', ginkgoC: '#faea92', moundGold: '#e2bb55', moundDark: '#b68c32',
};

export const ACT3_AUTUMN_BEATS = [
  { id: 'B1', actLabel: '第三幕 · 秋', t0: 0.00, t1: 3.85, pose: 'watch', title: '纸飞机掠空写诗 · 旋落金银杏', sisAct: '仰看头顶纸飞机', broAct: '追看旋落金银杏' },
  { id: 'B2', actLabel: '第三幕 · 秋', t0: 3.85, t1: 5.35, pose: 'catch', title: '弟伸手握住银杏叶梗 · 向右目送飞机', sisAct: '侧目惊喜微笑', broAct: '捏叶向姐展示' },
  { id: 'B3', actLabel: '第三幕 · 秋', t0: 5.35, t1: 6.80, pose: 'share', title: '把发光的银杏叶夹进同一页画册', sisAct: '捧书温柔相视', broAct: '放叶入书浅笑' },
  { id: 'B4', actLabel: '第三幕 · 秋', t0: 6.80, t1: 8.20, pose: 'keep',  title: '怀抱银杏书签 · 清秋微风拂林', sisAct: '拥书微笑珍藏', broAct: '并肩温暖相伴' },
];

const PATH_CTRL = [[-8.5, 20], [-4.0, 11], [-0.4, 3.5], [0.2, 0.5], [1.8, -8], [2.4, -18], [1.0, -30]];

// Gentle continuous left-to-right drift so C2 seam glides attach with zero velocity discontinuity!
const CAM_KNOTS = [
  { t: 0.00, tgt: [-0.95, 3.58, 0.95], dist: 28.6, pitchDeg: 12.0, azim:  0.016, focusBand: 0.60, maxBlur: 7.6 },
  { t: 1.05, tgt: [-0.25, 3.52, 0.98], dist: 27.2, pitchDeg: 11.7, azim:  0.008, focusBand: 0.62, maxBlur: 7.4 },
  { t: 2.85, tgt: [ 0.00, 3.42, 1.00], dist: 25.4, pitchDeg: 11.4, azim:  0.002, focusBand: 0.64, maxBlur: 7.1 },
  { t: 5.20, tgt: [ 0.15, 3.34, 1.04], dist: 23.8, pitchDeg: 11.1, azim: -0.012, focusBand: 0.65, maxBlur: 7.0 },
  { t: 7.30, tgt: [ 1.35, 3.46, 0.98], dist: 26.2, pitchDeg: 11.6, azim: -0.010, focusBand: 0.64, maxBlur: 7.3 },
  { t: 8.20, tgt: [ 2.60, 3.52, 0.95], dist: 27.8, pitchDeg: 11.9, azim: -0.008, focusBand: 0.62, maxBlur: 7.5 },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };

function makeSunbeamTex() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.0, 'rgba(255, 249, 222, 0.42)');
  gr.addColorStop(0.55, 'rgba(255, 244, 200, 0.18)');
  gr.addColorStop(1.0, 'rgba(255, 244, 200, 0.0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(42, 0); g.lineTo(86, 0); g.lineTo(124, 256); g.lineTo(4, 256); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePaleSunDiscPopup(H, { x = -3.8, z = -32.5, radius = 3.8, sinkY = -1.15 } = {}) {
  const pts = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    return [Math.cos(a) * radius, radius + Math.sin(a) * radius];
  });
  const disc = makeCard(pts, {
    paper: H.paper, thickness: 0.10, edgeWidth: 0.06, edgeColor: '#faf2de', ink: '#7d5c32',
    contact: { amount: 0, height: 0 }, pxPerUnit: 56, seed: 303, back: 'mirror', folds: [],
    glowColor: '#fff0a8', glow: 0.24,
    paint: (P) => {
      const cy = radius;
      P.draw((g) => {
        const ringG = g.createRadialGradient(0, cy * 0.92, radius * 0.2, 0, cy, radius);
        ringG.addColorStop(0.0, '#fff9d6'); ringG.addColorStop(0.70, '#fae298');
        ringG.addColorStop(0.95, '#efd078'); ringG.addColorStop(1.0, '#fbf3e0');
        g.fillStyle = ringG; g.beginPath(); g.arc(0, cy, radius, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#faf2de'; g.lineWidth = 0.22; g.beginPath(); g.arc(0, cy, radius - 0.11, 0, Math.PI * 2); g.stroke();
      });
      P.felt(0.30);
    },
  });
  disc.position.y = sinkY;
  const wrap = new THREE.Group(); wrap.add(disc);
  return H.popup(null, null, { node: wrap, height: radius * 2, x, z, yaw: 0, level: true, sway: 0, effects: 1 });
}

export async function buildAct3(H, core, offsetX = 104) {
  const V = '?v=50';
  const [imgWatch, imgCatch, imgShare, imgKeep, imgGinkgoTree, imgRoseTree, imgBalloon, imgGinkgo] = await Promise.all([
    core.loadImage(`./assets/poses/autumn_1_watch.png${V}`),
    core.loadImage(`./assets/poses/autumn_2_catch.png${V}`),
    core.loadImage(`./assets/poses/autumn_3_share.png${V}`),
    core.loadImage(`./assets/poses/autumn_4_keep.png${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_tree.png${V}`),
    core.loadImage(`./assets/props/autumn_rose_tree.png${V}`),
    core.loadImage(`./assets/props/autumn_hot_air_balloon.png${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_leaf.png${V}`),
  ]);

  const group = new THREE.Group(); group.name = 'act3_autumn'; group.position.x = offsetX; H.scene.add(group);
  const popups = [];
  const addPop = (h, noSquash = false) => { if (noSquash) h.noFoldSquash = true; group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(3028);

  const pathLine = P2.pathLine(PATH_CTRL);
  group.add(core.createSeasonGround(H, {
    baseColor: C.ground, seed: 3028, deckleLeft: true, deckleColor: '#fcf3de', liftY: 0.016,
  }, ({ g, bounds, ppu, washes, torn, bandOf, line, drifts }) => {
    washes([C.washA, C.washB, C.washC, C.washD, C.washA]);
    for (const [px, pz, rx, rz] of [[-12, -4, 9, 5], [0, 3, 9.5, 5], [12, -5, 9, 5], [-4, -16, 10, 5]]) {
      torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 6, depth: 0.14, wobble: 0.08, n: 60 }), 'rgba(252,244,218,0.55)', 'rgba(255,250,236,0.34)');
    }
    torn(bandOf(pathLine.pts, 2.05), C.path, 'rgba(255,252,242,0.82)');
    line(pathLine.pts, 1.62, P2.rgba(C.pathHi, 0.72));
    const leafCols = ['#eed058', '#e5ba44', '#f6df7e', '#b8ad68', '#d49a45'];
    drifts((px, py) => {
      if (pathLine.dist(bounds.x0 + px / ppu, bounds.z0 + py / ppu) < 2.2) return;
      g.fillStyle = P2.rgba(leafCols[Math.floor(rnd() * leafCols.length)], 0.62);
      g.beginPath(); g.ellipse(px, py, 2.2 + rnd() * 2.0, 1.3 + rnd() * 1.3, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
    });
  }));

  const paintHill = (col, dotCol) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.10), 0.32); P.felt(0.38);
    P.layer((g) => { g.fillStyle = P2.mix(col, '#fbf2dc', 0.44); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#fbf2dc', 0.44), { lip: 0.7, shadow: 0.55 });
    P.marks('dot', { color: dotCol, alpha: 0.48, size: 0.04, density: 0.36 });
    P.innerShade(P2.shade(col, -0.32), { alpha: 0.20, blurPx: 7 });
  };
  for (const [hx, hz, hw, hh, hc] of [
    [-21, -28, 21, 5.0, C.hillFar], [0, -29, 24, 3.4, C.hillFarMid], [21, -28, 21, 5.0, C.hillFar],
    [-16, -20, 17, 4.0, C.hillMid], [1, -21, 20, 3.0, C.hillMidLit], [17, -20, 17, 4.1, C.hillMid],
    [-13, -15, 13, 2.8, C.hillNear], [14, -15, 13, 2.9, C.hillNear],
  ]) {
    const layers = [0, 1, 2].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
      paint: paintHill(P2.shade(hc, -0.04 + k * 0.07), k % 2 ? C.ginkgoA : C.ginkgoC), z: k * 0.45,
    }));
    addPop(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz)), height: hh, x: hx, z: hz, level: true }));
  }

  addPop(makePaleSunDiscPopup(H, { x: -3.8, z: -32.5, radius: 3.8, sinkY: -1.15 }));
  const beamTex = makeSunbeamTex();
  const sunBeams = [-3.2, -0.6, 2.0].map((bx, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, opacity: 0.22 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9.5), mat);
    m.position.set(bx, 4.4, -18.5 + i * 1.2); m.rotation.z = -0.22 - i * 0.04; group.add(m);
    return { mat, phase: i * 1.4 };
  });

  // Warm Storybook Gouache Patchwork Hot-Air Balloon (`autumn_hot_air_balloon.png`, replacing obscure golden astrolabe!)
  const BALLOON_H = 4.95;
  const balloonCard = imageCard(imgBalloon, { height: BALLOON_H, paper: H.paper, thickness: 0.08, rim: 0, contact: 0, tooth: 0.34, back: 'mirror', maxPx: 1024 });
  const balloonPivot = new THREE.Group(); balloonPivot.add(balloonCard);
  const balloonPop = addPop(H.popup(null, null, { node: balloonPivot, height: BALLOON_H + 3.2, x: 5.8, z: -19.8, yaw: -0.06, level: true, sway: 0 }), true);

  // Grounded Ginkgo & Rose Trees: sunk bark roots (`-0.28m`) + rich warm-umber contact shadow (`makeGroundShadowMesh`)!
  for (const [tx, tz, th, tyaw, flipX, sw] of [
    [-9.6, -2.8, 9.6,  0.16, false, 0.22],
    [ 9.4, -3.4, 9.4, -0.15, true,  0.22],
    [-14.2, -11.4, 8.8, 0.10, true, 0.18],
    [13.8, -11.8, 8.6, -0.10, false, 0.18],
  ]) {
    const wrap = new THREE.Group();
    const sh = core.makeGroundShadowMesh(THREE, 4.5, 1.55, 0.94); sh.position.set(0, 0.022, 0.05);
    const gCard = imageCard(imgGinkgoTree, { height: th, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.18, tooth: 0.34, back: 'kraft', flipX, maxPx: 1200 });
    gCard.position.y = -0.28;
    wrap.add(sh, gCard);
    addPop(H.popup(null, null, { node: wrap, height: th, x: tx, z: tz, yaw: tyaw, sway: sw }));
  }
  for (const [tx, tz, th, tyaw, flipX] of [[-6.6, -9.8, 6.5, 0.12, false], [6.9, -10.4, 6.3, -0.12, true]]) {
    const wrap = new THREE.Group();
    const sh = core.makeGroundShadowMesh(THREE, 3.2, 1.15, 0.90); sh.position.set(0, 0.022, 0.05);
    const rCard = imageCard(imgRoseTree, { height: th, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.18, tooth: 0.34, back: 'mirror', flipX, maxPx: 960 });
    rCard.position.y = -0.48;
    wrap.add(sh, rCard);
    addPop(H.popup(null, null, { node: wrap, height: th, x: tx, z: tz, yaw: tyaw, sway: 0.16 }));
  }

  // NEW 3D NEAR-CAMERA BOKEH FOREGROUND (`z = +7.8` inside 26° frustum corners)!
  for (const [fgX, fgZ, fgH, flip] of [[-6.9, 7.8, 2.75, false], [6.9, 8.0, 2.65, true]]) {
    const fgWrap = new THREE.Group();
    const fgRose = imageCard(imgRoseTree, { height: fgH, paper: H.paper, thickness: 0.06, rim: 0, contact: 0, tooth: 0.30, back: 'mirror', flipX: flip, maxPx: 640 });
    fgRose.position.y = -0.45; fgWrap.add(fgRose);
    addPop(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.14 : 0.14, sway: 0.24, level: true }), true);
  }

  // Pixel-locked 4-pose sibling standee (`noFoldSquash = true`, Sister mole-free!)
  const standeeRoot = new THREE.Group(), standeePivot = new THREE.Group();
  const shadowMesh = core.makeGroundShadowMesh(THREE, 4.4, 1.25, 0.92);
  const cOpts = { height: STAND_H, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', maxPx: 1200 };
  const poseMeshes = { watch: imageCard(imgWatch, cOpts), catch: imageCard(imgCatch, cOpts), share: imageCard(imgShare, cOpts), keep: imageCard(imgKeep, cOpts) };
  poseMeshes.catch.visible = poseMeshes.share.visible = poseMeshes.keep.visible = false;
  standeePivot.add(poseMeshes.watch, poseMeshes.catch, poseMeshes.share, poseMeshes.keep);
  standeeRoot.add(shadowMesh, standeePivot);
  const standeePopup = addPop(H.popup(null, null, { node: standeeRoot, height: STAND_H, x: 0, z: STANDEE_Z, yaw: 0, level: true, sway: 0 }), true);
  const standeeAtY = standeePopup.group.position.y;
  standeePivot.position.set(0, -standeeAtY - 0.05, 0);
  shadowMesh.position.set(0, -standeeAtY + 0.024, 0.04);

  const heroCatchLeaf = imageCard(imgGinkgo, { height: 1.08, paper: H.paper, thickness: 0.035, rim: 0, contact: 0, tooth: 0.32, back: 'mirror', maxPx: 512 });
  heroCatchLeaf.position.y = -0.54;
  const driftingLeaf = new THREE.Group(); driftingLeaf.add(heroCatchLeaf); group.add(driftingLeaf);

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.5, seed: 308, wind: [0.65, 0.14] });
  life.motes({ count: 36, colors: ['#fff8d0', '#ffe484', '#fff0a6'], size: [0.026, 0.050], speed: [0.16, 0.32], height: [0.3, 3.2], rise: 0.10, glow: 0.85 });

  const heroLeaves = [
    [-8.2, 6.8, 0.86, 0.0, 0.90, false], [-5.4, 4.6, 0.76, 1.3, 0.82, false], [5.2, 5.8, 0.82, 2.1, 0.86, false], [8.0, 7.6, 0.88, 3.0, 0.88, false],
    [-6.6, -3.5, 0.80, 0.6, 0.78, false], [6.4, -4.2, 0.82, 2.5, 0.80, false], [-4.8, -9.5, 0.84, 1.8, 0.82, false], [4.8, -10.8, 0.84, 3.6, 0.80, false],
    [-9.5, 11.4, 1.28, 0.4, 1.15, true], [-3.8, 12.2, 1.38, 2.6, 1.10, true], [2.5, 11.6, 1.30, 4.8, 1.18, true], [-6.8, 10.8, 1.20, 6.7, 1.12, true],
  ].map(([lx, lz, sc, phase, spd, isFg]) => {
    const lMesh = imageCard(imgGinkgo, { height: sc, paper: H.paper, thickness: 0.03, rim: 0, contact: 0, tooth: 0.30, back: 'mirror', maxPx: 256 });
    group.add(lMesh);
    return { mesh: lMesh, lx, lz, phase, spd, isFg };
  });

  const shakeWorld = evalWorldPlanePos(core.ACT_TIMELINE.autumn.t0 + LEAF_SHAKE_T);
  const shakeOrigin = [shakeWorld[0] - offsetX, shakeWorld[1], shakeWorld[2]];
  let curPose = 'watch', curBeat = ACT3_AUTUMN_BEATS[0];

  const evalCamera = (localT) => {
    const k = core.interpKeyframes(CAM_KNOTS, clamp(localT, 0, ACT3_DURATION));
    const wTgt = [k.tgt[0] + offsetX, k.tgt[1], k.tgt[2]];
    return {
      pos: polarCameraPos({ target: wTgt, azim: k.azim, pitchDeg: k.pitchDeg, dist: k.dist, time: localT, drift: 0.10 }),
      tgt: wTgt, target: wTgt, azim: k.azim, yaw: k.azim,
      pitchDeg: k.pitchDeg, dist: k.dist, fov: k.fov, focusZ: STANDEE_Z, focusBand: k.focusBand, maxBlur: k.maxBlur,
    };
  };

  const update = (localT, dt) => {
    life.update(dt, H.target);
    const clampedT = clamp(localT, 0, ACT3_DURATION);
    curBeat = ACT3_AUTUMN_BEATS.find((b) => clampedT < b.t1) || ACT3_AUTUMN_BEATS[ACT3_AUTUMN_BEATS.length - 1];
    curPose = curBeat.pose;
    for (const [k, m] of Object.entries(poseMeshes)) m.visible = (k === curPose);

    standeePivot.scale.set(1, 1 + Math.sin(clampedT * 2.1) * 0.006, 1);
    standeePivot.rotation.set(0, 0, Math.sin(clampedT * 1.65) * 0.007);

    // Hot-air balloon drifts gently upward, rightward & deeper along Z into the golden autumn valley!
    const uAct = clampedT / ACT3_DURATION;
    balloonPop.group.position.x = 5.6 + uAct * 2.1;
    balloonPop.group.position.z = -19.4 - uAct * 4.2;
    balloonCard.position.y = 3.05 + uAct * 0.95 + Math.sin(clampedT * 1.15) * 0.14;
    balloonPivot.rotation.z = Math.sin(clampedT * 0.95) * 0.038;

    for (const sb of sunBeams) sb.mat.opacity = 0.18 + 0.07 * Math.sin(clampedT * 1.45 + sb.phase);

    if (clampedT >= LEAF_SHAKE_T && clampedT < LEAF_CATCH_T) {
      driftingLeaf.visible = true;
      const u = sm((clampedT - LEAF_SHAKE_T) / (LEAF_CATCH_T - LEAF_SHAKE_T));
      driftingLeaf.position.set(
        shakeOrigin[0] + (0.09 - shakeOrigin[0]) * u + Math.sin(u * Math.PI * 2) * 0.36 * (1 - u),
        shakeOrigin[1] + (4.12 - shakeOrigin[1]) * u + Math.sin(u * Math.PI) * 0.22,
        shakeOrigin[2] + (STANDEE_Z + 0.06 - shakeOrigin[2]) * u,
      );
      driftingLeaf.rotation.set(0.28 * (1 - u), Math.sin(u * Math.PI * 2.5) * 0.65 * (1 - u), -0.52 * (1 - u));
    } else {
      driftingLeaf.visible = false;
    }

    for (const lf of heroLeaves) {
      if (lf.isFg) {
        const cyc = ((localT * lf.spd + lf.phase) % 7.5) / 7.5;
        lf.mesh.position.set(-10.5 + cyc * 21.0, 4.8 - cyc * 3.8 + Math.sin(cyc * Math.PI * 2) * 0.35, lf.lz - cyc * 6.5);
        lf.mesh.rotation.set(0.35 + cyc * 1.4, cyc * 2.2, Math.cos(localT * 1.8 + lf.phase) * 0.45);
      } else {
        const cyc = ((localT * lf.spd + lf.phase) % 8.0) / 8.0;
        lf.mesh.position.set(lf.lx + cyc * 3.6 + Math.sin(localT * 1.4 + lf.phase) * 0.55, 8.0 - cyc * 7.4, lf.lz);
        lf.mesh.rotation.set(Math.sin(localT * 1.5 + lf.phase) * 0.28, Math.sin(localT * 1.1 + lf.phase) * 0.42, Math.cos(localT * 1.3 + lf.phase) * 0.35);
      }
    }
  };

  const reset = () => { life.reset(H.target); curPose = 'watch'; curBeat = ACT3_AUTUMN_BEATS[0]; update(0, 0); };

  return {
    id: 'autumn', offsetX, group, life, popups, mood: core.SEASON_MOODS.autumn,
    bgColor: C.sky, beyondColor: C.beyond, camKeys: CAM_KNOTS,
    poemEntry: {
      line1: FILM_CONFIG.poems.autumn.line1,
      line2: FILM_CONFIG.poems.autumn.line2,
      skyTop: '8.8%',
      skyLeft: '50%',
      skyColor: '#351e0b', skyColor2: '#4e2e14',
      skyShadow: '0 1px 10px rgba(252,246,232,0.94), 0 1px 2px rgba(255,252,242,0.98)',
      skyWindow: [0.65, 2.40, 7.00, 7.60], // `17.85..19.60s`: brushed open right as C2 glide settles!
    },
    beats: ACT3_AUTUMN_BEATS, evalCamera, update, reset,
    getTelemetry: () => ({
      act: 'autumn', slowWalkSec: 0, baseJitterPx: 0, pose: curPose, beat: curBeat.id,
      sister: { action: curBeat.sisAct, pose: curPose },
      brother: { action: curBeat.broAct, pose: curPose },
    }),
  };
}
