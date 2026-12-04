// papercraft_film / play / play_act_autumn.js
// Interactive Autumn Stage (offsetX = 104): Hand-Painted Patchwork Hot-Air Balloon (`autumn_hot_air_balloon.png`, burner flame aligned to mouth),
// Deeply Sunk Ginkgo/Rose Roots + Dark Contact Shadows, 3D Bokeh Foreground Roses & Catchable Hero Ginkgo Leaf.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { paintHillCard, addGroundedProp, createSpringRunner } from './play_world_helpers.js?v=46';

const BALLOON_H = 6.9;

function buildHandPaintedHotAirBalloon(H, imgBalloon) {
  const { THREE, paper } = H;
  const root = new THREE.Group();
  const card = imageCard(imgBalloon, { height: BALLOON_H, paper, thickness: 0.08, rim: 0, contact: 0, tooth: 0.34, back: 'mirror', maxPx: 1024 });
  root.add(card);

  // Calibrated to `autumn_hot_air_balloon.png` (594x957): basket rim ~19% H, envelope throat ~32% H -> burner flame sits at `0.215 * H`!
  const flameMesh = makeCard([[0, 0], [0.24, 0.30], [0, 0.72], [-0.24, 0.30]], {
    paper, thickness: 0.02, edgeWidth: 0.015, edgeColor: '#fff8d4', seed: 904, back: 'mirror', folds: [],
    glowColor: '#ffbe42', glow: 0.78,
    paint: (P) => { P.gradient('#fff7bc', '#ff8c24', 0.4); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0.32, 0.28, 0, Math.PI * 2); gc.fill(); }); },
  });
  flameMesh.position.set(0, BALLOON_H * 0.215, 0.14);
  flameMesh.scale.setScalar(0.55);
  H.glowing(flameMesh);
  root.add(flameMesh);
  return { group: root, flameMesh };
}

export async function buildPlayAutumn(H, core, { onBurst, audio, haptics }) {
  const V = '?v=50';
  const [aWatch, aCatch, aShare, aKeep, imgGinkgoTree, imgRoseTree, imgGinkgoLeaf, imgBalloon] = await Promise.all([
    core.loadImage(`./assets/poses/autumn_1_watch.webp${V}`),
    core.loadImage(`./assets/poses/autumn_2_catch.webp${V}`),
    core.loadImage(`./assets/poses/autumn_3_share.webp${V}`),
    core.loadImage(`./assets/poses/autumn_4_keep.webp${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_tree.webp${V}`),
    core.loadImage(`./assets/props/autumn_rose_tree.webp${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_leaf.webp${V}`),
    core.loadImage(`./assets/props/autumn_hot_air_balloon.webp${V}`),
  ]);

  const { THREE } = H;
  const A_OFF = core.ACT_STRIDE_X * 2;
  const springAnim = createSpringRunner();
  const group = new THREE.Group(); group.name = 'play_autumn'; group.position.x = A_OFF; H.scene.add(group);
  const popups = [], interactables = [];
  const addAu = (h) => { h.noFoldSquash = true; h.reset(1); group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(3028);
  const pathLine = P2.pathLine([[-8.5, 20], [-4.0, 11], [-0.4, 3.5], [0.2, 0.5], [1.8, -8], [2.4, -18], [1.0, -30]]);

  group.add(core.createSeasonGround(H, { baseColor: '#ead7ab', ppu: 17, seed: 3028, deckleLeft: true, deckleColor: '#fcf3de', liftY: 0.016 }, ({ g, bounds, ppu, washes, torn, bandOf, line, drifts }) => {
    washes(['#f5ead0', '#e4cc96', '#d8cca0', '#efe0ba']);
    torn(bandOf(pathLine.pts, 2.05), '#fcf6e6', 'rgba(255,252,242,0.82)');
    line(pathLine.pts, 1.55, P2.rgba('#fffdf6', 0.72));
    const cols = ['#eed058', '#e5ba44', '#f6df7e', '#d49a45'];
    drifts((px, py) => {
      if (pathLine.dist(bounds.x0 + px / ppu, bounds.z0 + py / ppu) < 2.2) return;
      g.fillStyle = P2.rgba(cols[Math.floor(rnd() * cols.length)], 0.65);
      g.beginPath(); g.ellipse(px, py, 2.3, 1.4, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
    }, { n: 4500 });
  }));

  for (const [hx, hz, hw, hh, hc] of [[-22, -27, 22, 4.6, '#b8b69c'], [0, -28, 24, 3.5, '#c6bc98'], [20, -27, 22, 4.5, '#7d726f'], [-15, -19, 17, 3.8, '#d9be82'], [16, -19, 17, 3.9, '#d6be80']]) {
    addAu(paintHillCard(H, rnd, hx, hz, hw, hh, hc, 2, '#fbf2dc'));
  }

  // Hand-Painted Patchwork Hot-Air Balloon (Hold-to-Climb + calibrated mouth flame!)
  const balloon = buildHandPaintedHotAirBalloon(H, imgBalloon);
  balloon.group.scale.setScalar(0.86);
  const bState = { x: 5.6, y: 1.65, z: -13.2, lift: 0, liftV: 0, flared: false, flameT: 0, holding: false };
  balloon.group.position.set(bState.x, bState.y, bState.z);
  group.add(balloon.group);

  const pulseBalloon = () => {
    bState.liftV = Math.max(bState.liftV, 2.6); bState.flameT = 1.45;
    springAnim.bounce(balloon.group, 0.86, 0.10); audio.playFlameWhoosh(); haptics?.tap();
    onBurst([A_OFF + bState.x, bState.y + bState.lift + 1.5, bState.z + 1.0], { colors: ['#fffdf5', '#ffdf88', '#ffb35c'], count: 18, speed: 3.2 });
  };
  interactables.push({
    id: 'autumn_balloon', season: 'autumn', kind: 'balloon', holdable: true, worldPos: [A_OFF + bState.x, 4.5, bState.z], hitObjects: [balloon.group],
    onHoldStart: () => { bState.holding = true; pulseBalloon(); },
    onHoldEnd: () => { bState.holding = false; },
    onTrigger: pulseBalloon,
  });

  // Autumn Siblings with deep warm-brown contact shadow
  const auRoot = new THREE.Group(), auPivot = new THREE.Group();
  const auSh = core.makeGroundShadowMesh(THREE, 4.4, 1.25, 0.92);
  auSh.position.set(0, 0.022, 0.04);
  auRoot.add(auSh, auPivot);
  const auOrder = ['watch', 'catch', 'share', 'keep'];
  const auMeshes = {};
  for (const [k, img] of [['watch', aWatch], ['catch', aCatch], ['share', aShare], ['keep', aKeep]]) {
    const m = imageCard(img, { height: 5.05, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', maxPx: 1024 });
    m.visible = k === 'watch'; auPivot.add(m); auMeshes[k] = m;
  }
  addAu(H.popup(null, null, { node: auRoot, height: 5.05, x: 0, z: 1.15, level: true, sway: 0 }));
  let auPoseIdx = 0;
  const setPose = (name) => { auPoseIdx = Math.max(0, auOrder.indexOf(name)); for (const [k, m] of Object.entries(auMeshes)) m.visible = (k === name); };
  interactables.push({
    id: 'autumn_siblings', season: 'autumn', kind: 'siblings', worldPos: [A_OFF, 2.5, 1.15], hitObjects: Object.values(auMeshes),
    onTrigger: () => {
      auPoseIdx = (auPoseIdx + 1) % auOrder.length; setPose(auOrder[auPoseIdx]);
      springAnim.bounce(auPivot, 1, 0.10); audio.playRingChime(auPoseIdx + 2); haptics?.tap();
    },
  });

  // Catchable Hero Glowing Ginkgo Leaf
  const heroLeafMesh = imageCard(imgGinkgoLeaf, { height: 1.45, paper: H.paper, thickness: 0.04, rim: 0, contact: 0, tooth: 0.30, back: 'mirror', maxPx: 512, glowColor: '#ffe478', glow: 0.65 });
  H.glowing(heroLeafMesh);
  const heroLeaf = { mesh: heroLeafMesh, state: 'idle', x: -3.5, y: 6.2, z: 1.5, t: 0, caughtCount: 0 };
  heroLeafMesh.visible = false; group.add(heroLeafMesh);

  const dropHeroLeaf = (fromX) => {
    heroLeaf.state = 'falling'; heroLeaf.x = fromX * 0.45; heroLeaf.y = 6.6; heroLeaf.z = 1.6; heroLeaf.t = 0;
    heroLeafMesh.visible = true; heroLeafInteract.worldPos = [A_OFF + heroLeaf.x, heroLeaf.y + 0.72, heroLeaf.z];
  };
  const catchHeroLeaf = () => {
    if (heroLeaf.state !== 'falling') return;
    heroLeaf.state = 'toBook'; heroLeaf.t = 0; heroLeaf.caughtCount++;
    audio.playRingChime(6); haptics?.chime();
    onBurst([A_OFF + heroLeaf.x, heroLeaf.y, heroLeaf.z], { colors: ['#fff7b8', '#ffe062', '#ffffff'], count: 20, speed: 3.4 });
  };
  const heroLeafInteract = { id: 'autumn_hero_leaf', season: 'autumn', kind: 'hero_leaf', worldPos: [A_OFF - 2.0, 5.2, 1.6], hitObjects: [heroLeafMesh], onTrigger: catchHeroLeaf };
  interactables.push(heroLeafInteract);

  // Deeply Sunk Ginkgo (`y = -0.28`, shadow 4.5x1.55) & Rose Trees (`y = -0.48`, shadow 3.2x1.15)
  const addTree = (img, tx, tz, th, flipX, idx, isRose = false) => {
    const tr = addGroundedProp(H, core, group, popups, img, tx, tz, th, {
      flipX, yaw: flipX ? -0.14 : 0.14, sway: isRose ? 0.16 : 0.22,
      sinkY: isRose ? -0.48 : -0.28,
      shadowW: isRose ? 3.2 : 4.5, shadowD: isRose ? 1.15 : 1.55, shadowOpacity: isRose ? 0.90 : 0.94,
      back: isRose ? 'mirror' : 'kraft',
    });
    interactables.push({
      id: `autumn_tree_${idx}`, season: 'autumn', kind: 'ginkgo', worldPos: [A_OFF + tx, th * 0.55, tz], hitObjects: [tr.card],
      onTrigger: () => {
        springAnim.bounce(tr.wrap, 1, 0.12); audio.playFlap({ size: 0.52, up: true, gain: 0.30, seed: 810 + idx }); haptics?.tap();
        onBurst([A_OFF + tx, th * 0.65, tz + 0.8], { colors: ['#f7d959', '#ffe88a', '#e6a832'], count: 24, speed: 3.2 });
        dropHeroLeaf(tx);
      },
    });
  };
  [[-22.5, -5.8, 8.6, false], [-9.4, -3.0, 9.4, false], [9.4, -3.4, 9.2, true], [-14.0, -11.4, 8.6, true], [20.2, -6.8, 8.4, true]].forEach(([x, z, h, f], i) => addTree(imgGinkgoTree, x, z, h, f, i, false));
  [[-6.4, -9.8, 6.4, false], [6.8, -10.2, 6.2, true]].forEach(([x, z, h, f], i) => addTree(imgRoseTree, x, z, h, f, 10 + i, true));

  // 3D Near-Camera Bokeh Foreground Red Roses (`z = +7.8..+8.0`)
  for (const [fgX, fgZ, fgH, flip] of [[-6.9, 7.8, 2.70, false], [6.9, 8.0, 2.60, true]]) {
    const fgWrap = new THREE.Group();
    const fgRose = imageCard(imgRoseTree, { height: fgH, paper: H.paper, thickness: 0.06, rim: 0, contact: 0, tooth: 0.30, back: 'mirror', flipX: flip, maxPx: 640 });
    fgRose.position.y = -0.45; fgWrap.add(fgRose);
    addAu(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.14 : 0.14, sway: 0.22, level: true }));
  }

  // Midground & Z-axis foreground drifting hand-painted golden ginkgo leaves
  const auLeaves = [
    [-8, 6.8, 0.88, 0.0, false], [5.4, 5.8, 0.85, 1.8, false], [-2.5, -2.5, 0.86, 2.2, false],
    [-8.5, 11.2, 1.25, 0.8, true], [-2.5, 11.8, 1.32, 3.1, true], [3.2, 11.4, 1.28, 4.9, true],
  ].map(([lx, lz, sc, ph, isFg]) => {
    const m = imageCard(imgGinkgoLeaf, { height: sc, paper: H.paper, thickness: 0.03, rim: 0, contact: 0, tooth: 0.3, back: 'mirror', maxPx: 256 });
    group.add(m); return { mesh: m, lx, lz, ph, isFg };
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.5, seed: 308, wind: [0.65, 0.14] });
  life.motes({ count: 32, colors: ['#fff8d0', '#ffe484', '#fff0a6'], size: [0.026, 0.050], speed: [0.16, 0.32], height: [0.3, 3.2], rise: 0.10, glow: 0.85 });

  let canopyTriggered = false;
  const update = (t, dt, state) => {
    springAnim.step(dt);
    if (bState.holding) {
      bState.liftV = Math.min(3.0, bState.liftV + dt * 5.0); bState.flameT = 0.95;
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) {
        haptics?.holdTick();
        onBurst([A_OFF + bState.x, bState.y + bState.lift + 1.4, bState.z + 0.8], { colors: ['#fffdf4', '#ffdf88'], count: 6, speed: 2.2 });
      }
    } else bState.liftV = (bState.lift > 0 || bState.liftV > 0) ? bState.liftV - 1.9 * dt : 0;
    bState.lift = Math.max(0, Math.min(4.2, bState.lift + bState.liftV * dt));
    if (bState.lift >= 4.2) bState.liftV = Math.min(0, bState.liftV);
    bState.flameT = Math.max(0, bState.flameT - dt);
    balloon.group.position.set(bState.x + Math.sin(t * 0.45) * 0.65, bState.y + bState.lift + Math.sin(t * 1.1) * 0.20, bState.z);
    balloon.group.rotation.z = Math.sin(t * 0.8) * 0.035;
    if (balloon.flameMesh) balloon.flameMesh.scale.setScalar(0.45 + (bState.flameT > 0 ? 0.90 * Math.min(1, bState.flameT) : 0) + Math.sin(t * 18) * 0.08);
    if (state.mode === 'flying' && !bState.flared && Math.abs(state.planePos[0] - (A_OFF + bState.x)) < 6.8) { bState.flared = true; pulseBalloon(); }
    if (state.mode === 'flying' && !canopyTriggered && state.planePos[0] > A_OFF - 6.0 && state.planePos[0] < A_OFF + 4.0) {
      canopyTriggered = true; setPose('share');
      onBurst([A_OFF, 6.2, 0.8], { colors: ['#f7d959', '#ffe88a', '#e8aa30'], count: 30, speed: 3.2 });
    }

    if (heroLeaf.state === 'falling') {
      heroLeaf.t += dt; heroLeaf.y -= dt * 0.68; heroLeaf.x += Math.sin(heroLeaf.t * 2.2) * dt * 1.15;
      heroLeafMesh.position.set(heroLeaf.x, heroLeaf.y, heroLeaf.z);
      heroLeafMesh.rotation.set(0.25, Math.sin(heroLeaf.t * 2.5) * 0.45, Math.cos(heroLeaf.t * 2.0) * 0.35);
      heroLeafInteract.worldPos = [A_OFF + heroLeaf.x, heroLeaf.y + 0.72, heroLeaf.z];
      if (heroLeaf.y < 0.8) { heroLeaf.state = 'idle'; heroLeafMesh.visible = false; }
    } else if (heroLeaf.state === 'toBook') {
      heroLeaf.t += dt; const u = Math.min(1, heroLeaf.t / 0.65);
      heroLeafMesh.position.set(heroLeaf.x + (-0.25 - heroLeaf.x) * u, heroLeaf.y + (2.75 - heroLeaf.y) * u + Math.sin(u * Math.PI) * 0.8, 1.35);
      heroLeafMesh.scale.setScalar(1 - u * 0.45);
      if (u >= 1) {
        heroLeaf.state = 'idle'; heroLeafMesh.visible = false; heroLeafMesh.scale.setScalar(1);
        setPose(auPoseIdx === 2 ? 'keep' : 'share'); springAnim.bounce(auPivot, 1, 0.11);
        onBurst([A_OFF - 0.2, 2.8, 1.5], { colors: ['#fff7bf', '#ffe168', '#ffffff'], count: 24, speed: 2.8 });
      }
    }

    auPivot.scale.set(1, 1 + Math.sin(t * 2.1) * 0.006, 1);
    const swirl = bState.lift > 0.3 ? bState.lift * 0.35 : 0;
    for (const lf of auLeaves) {
      const cyc = ((t * (lf.isFg ? 1.05 : 0.85 + swirl * 0.4) + lf.ph) % 7.5) / 7.5;
      if (lf.isFg) lf.mesh.position.set(-9.5 + cyc * 19.0, 5.0 - cyc * 4.0 + Math.sin(cyc * Math.PI * 2) * 0.35, lf.lz);
      else lf.mesh.position.set(lf.lx + cyc * 6.0 + Math.sin(t * 3 + lf.ph) * swirl, 7.6 - cyc * 6.8 + Math.sin(cyc * Math.PI * 2) * 0.35, lf.lz);
      lf.mesh.rotation.set(0.3 + cyc * 1.4, cyc * 2.1, Math.cos(t * 1.8 + lf.ph) * 0.4);
    }
  };

  const reset = () => {
    bState.flared = false; bState.lift = 0; bState.liftV = 0; bState.flameT = 0; bState.holding = false;
    canopyTriggered = false; heroLeaf.state = 'idle'; heroLeafMesh.visible = false; setPose('watch');
  };
  return {
    group, life, popups, interactables, setPose, update, reset,
    hasAstrolabe: false, hasBalloon: true, hasHandPaintedBalloon: true,
    getBalloonLift: () => +bState.lift.toFixed(2),
    getHeroLeafCaught: () => heroLeaf.caughtCount,
  };
}
