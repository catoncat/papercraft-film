// papercraft_film / play / play_act_spring.js
// Interactive Spring Stage (offsetX = 0): Unbroken Arch Stream, Elevated Plank Footing (`root.position.y`),
// Left-Third Moon Bridge (`x = -3.05`), 3D Bokeh Foreground + Z-Axis Cloud Boat & Palm-Breeze (ZERO flat-card birds!).
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { paperMaterial, makeCard, imageCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { make3DPaperPlane } from '../seasons/seasons_core.js';
import { paintHillCard, addGroundedProp, createSpringRunner } from './play_world_helpers.js?v=46';

const BRIDGE = { x: -3.05, z: 0.70, span: 12.0, width: 3.50, crownH: 1.85 };
const streamX = (z) => BRIDGE.x - (z - BRIDGE.z) * 0.24 + Math.sin((z - BRIDGE.z) * 0.16) * 0.95;
const streamDist = (x, z) => Math.abs(x - streamX(z)) * 0.94;
// Bank paths stop cleanly AT the left & right bridge ramps so dirt NEVER paints over the arch river!
const LEFT_BANK_PATH = [[-25.0, 2.5], [-16.0, 1.5], [-9.05, 0.72]];
const RIGHT_BANK_PATH = [[2.95, 0.68], [12.5, -0.1], [25.0, -1.5]];

function makeOrigamiBoat(H, col = '#fffdf7', sailCol = '#fce8ee', sc = 0.56) {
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

function buildMoonBridge(H) {
  const { THREE, paper } = H, g = new THREE.Group();
  const hs = BRIDGE.span / 2, hw = BRIDGE.width / 2, Hc = BRIDGE.crownH;
  const deckY = (u) => Math.max(0, Hc * (1 - (u / hs) * (u / hs)));
  const slopeAt = (u) => (-2 * Hc * u) / (hs * hs);
  const archW = hs * 0.62, archH = Hc * 0.74;
  const wood = '#b57840', woodDark = '#7d4d25';

  const vaultPts = [[-hs * 1.02, 0], [-archW, 0]];
  for (let i = 1; i < 24; i++) { const a = Math.PI - (Math.PI * i) / 24; vaultPts.push([Math.cos(a) * archW, Math.sin(a) * archH]); }
  vaultPts.push([archW, 0], [hs * 1.02, 0]);
  for (let i = 32; i >= 0; i--) { const u = -hs * 1.02 + (2 * hs * 1.02 * i) / 32; vaultPts.push([u, deckY(u) + 0.02]); }
  const vaultGeo = new THREE.ExtrudeGeometry(new THREE.Shape(vaultPts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: BRIDGE.width, bevelEnabled: false, curveSegments: 1 });
  vaultGeo.translate(0, 0, -hw);
  const vaultMap = paper.map.clone(); vaultMap.repeat.set(3, 3); vaultMap.needsUpdate = true;
  const vaultMesh = new THREE.Mesh(vaultGeo, paperMaterial({ color: woodDark, map: vaultMap }));
  vaultMesh.castShadow = vaultMesh.receiveShadow = true; g.add(vaultMesh);

  const nPlanks = 21, segSpan = BRIDGE.span / nPlanks;
  for (let i = 0; i < nPlanks; i++) {
    const u = -hs + (i + 0.5) * segSpan, y = deckY(u), ang = Math.atan(slopeAt(u));
    const pHalf = ((segSpan / Math.cos(ang)) * 1.08) * 0.5;
    const col = i % 2 === 0 ? wood : P2.shade(wood, -0.07);
    const card = makeCard([[-pHalf, -hw], [pHalf, -hw], [pHalf, hw], [-pHalf, hw]], {
      paper, thickness: 0.075, edgeWidth: 0.04, seed: 210 + i, back: 'kraft', folds: [],
      paint: (P) => { P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.10), 0.4); P.felt(0.42); },
    });
    card.rotation.x = -Math.PI / 2;
    const piv = new THREE.Group(); piv.position.set(u, y + 0.055, 0); piv.rotation.z = ang; piv.add(card); g.add(piv);
  }

  const railH = 0.32;
  for (const [sg, zSign] of [[1, 1], [-1, -1]]) {
    const pts = [[-hs * 1.04, 0], [-archW, 0]];
    for (let i = 1; i < 24; i++) { const a = Math.PI - (Math.PI * i) / 24; pts.push([Math.cos(a) * archW, Math.sin(a) * archH]); }
    pts.push([archW, 0], [hs * 1.04, 0]);
    for (let i = 32; i >= 0; i--) { const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32; pts.push([u, deckY(u) + railH * (Math.abs(u) > hs ? 0.80 : 1)]); }
    const sideCard = makeCard(pts, {
      paper, thickness: 0.075, edgeWidth: 0.05, seed: sg > 0 ? 241 : 242, back: 'mirror', folds: ['bottom'],
      paint: (P) => { P.gradient(P2.shade(wood, 0.10), P2.shade(wood, -0.15), 0.5); P.felt(0.42); P.innerShade('#5e3818', { alpha: 0.24, blurPx: 8 }); },
    });
    sideCard.position.set(0, 0, zSign * (hw + 0.038)); g.add(sideCard);
    for (const postU of [-hs * 0.96, -hs * 0.48, 0, hs * 0.48, hs * 0.96]) {
      const post = makeCard(P2.shape.roundedRect(0.22, railH + 0.22, 0.04), {
        paper, thickness: 0.065, edgeWidth: 0.04, seed: 260, back: 'mirror', folds: ['bottom'],
        paint: (P) => { P.fill(P2.shade(wood, 0.15)); P.felt(0.35); },
      });
      post.position.set(postU, deckY(postU), zSign * (hw + 0.06)); g.add(post);
    }
  }
  return { group: g, deckY };
}

export async function buildPlaySpring(H, core, { onBurst, audio, haptics }) {
  const V = '?v=49';
  const [sisStand, sisWatch, sisWave, sisWait, broAim, broFlick, broThrow, broPass, imgTulip, imgMag, imgBoat] = await Promise.all([
    core.loadImage(`./assets/poses/sis_quiet_stand.webp${V}`),
    core.loadImage(`./assets/poses/sis_watch.webp${V}`),
    core.loadImage(`./assets/poses/sis_wave.webp${V}`),
    core.loadImage(`./assets/poses/sis_quiet_wait.webp${V}`),
    core.loadImage(`./assets/poses/bro_cool_aim.webp${V}`),
    core.loadImage(`./assets/poses/bro_cool_flick.webp${V}`),
    core.loadImage(`./assets/poses/bro_throw.webp${V}`),
    core.loadImage(`./assets/poses/bro_cool_pass.webp${V}`),
    core.loadImage(`./assets/props/spring_tulip_tree.webp${V}`),
    core.loadImage(`./assets/props/spring_magnolia_tree.webp${V}`),
    core.loadImage(`./assets/props/spring_cloud_sailboat.webp${V}`),
  ]);

  const { THREE } = H;
  const springAnim = createSpringRunner();
  const group = new THREE.Group(); group.name = 'play_spring'; H.scene.add(group);
  const popups = [], foldablePopups = [], interactables = [], windBendTargets = [];
  const addSp = (h, foldable = false) => {
    h.noFoldSquash = !foldable; h.reset(1); group.add(h.group); popups.push(h);
    if (foldable) foldablePopups.push(h);
    return h;
  };
  const rnd = P2.rng(2026);
  const leftPath = P2.pathLine(LEFT_BANK_PATH), rightPath = P2.pathLine(RIGHT_BANK_PATH);

  // Paint left/right bank paths FIRST, then continuous unbroken turquoise sakura stream ON TOP straight through arch!
  group.add(core.createSeasonGround(H, { baseColor: '#dfe4bc', ppu: 17, seed: 2026, deckleLeft: false, liftY: 0 }, ({ g, ppu, X, Z, washes, torn, bandOf, line, drifts }) => {
    washes(['#ced89c', '#dfe5b6', '#c3d18d', '#f2eab9']);
    for (const pl of [leftPath, rightPath]) {
      torn(bandOf(pl.pts, 1.62), '#f8efd3');
      line(pl.pts, 1.32, P2.rgba('#fff9ea', 0.58));
    }
    const sPts = []; for (let z = -54; z <= 27; z += 1.3) sPts.push([streamX(z), z]);
    torn(bandOf(sPts, (u) => 3.10 + Math.sin(u * 14) * 0.24), '#faf2dd', 'rgba(255,250,238,0.85)');
    torn(bandOf(sPts, (u) => 2.55 + Math.sin(u * 14) * 0.20), '#9ad0cc', 'rgba(240,252,250,0.68)');
    torn(bandOf(sPts, (u) => 1.48 + Math.cos(u * 11) * 0.16), P2.rgba('#5eaab0', 0.74), 'rgba(225,248,248,0.45)');
    for (const off of [-0.95, 0, 0.95]) line(sPts.map(([sx, sz]) => [sx + off + Math.sin(sz * 0.5) * 0.16, sz]), 0.12, 'rgba(250,255,254,0.68)');
    for (let k = 0; k < 130; k++) {
      const sz = -46 + rnd() * 70, sx = streamX(sz) + (rnd() - 0.5) * 3.4;
      g.fillStyle = k % 2 ? '#f5b8c6' : '#fff8f9';
      g.beginPath(); g.arc(X(sx), Z(sz), (0.12 + rnd() * 0.10) * ppu, 0, Math.PI * 2); g.fill();
    }
    drifts((x, y) => { g.fillStyle = rnd() < 0.5 ? '#f4c438' : '#e86834'; g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill(); }, { n: 4200 });
  }));

  const moonBridge = buildMoonBridge(H);
  addSp(H.popup(null, null, { node: moonBridge.group, height: 2.5, x: BRIDGE.x, z: BRIDGE.z, level: true }), false);

  // Set bridge plank elevation ON inner `root.position.y` (NOT `pop.group.position.y`, which `h.reset(1)` resets to `0.02`!)
  const makeBridgeActor = (uLocal, zOff, cardH, specs, seedBase) => {
    const root = new THREE.Group(), pivot = new THREE.Group();
    const sh = core.makeGroundShadowMesh(THREE, 1.32, 0.54, 0.88);
    sh.position.set(0, 0.008, 0.02);
    root.add(sh, pivot);
    root.position.y = moonBridge.deckY(uLocal) + 0.088;
    const meshes = {}; let idx = 0;
    for (const [k, s] of Object.entries(specs)) {
      const m = imageCard(s.img, { height: cardH, paper: H.paper, thickness: 0.075, rim: 0, contact: 0.12, tooth: 0.34, back: 'kraft', flipX: !!s.flipX, maxPx: 1024, seed: seedBase + idx++ });
      m.visible = idx === 1; pivot.add(m); meshes[k] = m;
    }
    const pop = addSp(H.popup(null, null, { node: root, height: cardH, x: BRIDGE.x + uLocal, z: BRIDGE.z + zOff, level: true, sway: 0 }), false);
    return { pop, pivot, meshes, setPose: (p) => { for (const [k, m] of Object.entries(meshes)) m.visible = (k === p); } };
  };

  const sister = makeBridgeActor(-0.80, -0.15, 4.48, {
    stand: { img: sisStand }, watch: { img: sisWatch }, wave: { img: sisWave, flipX: true }, wait: { img: sisWait, flipX: true },
  }, 301);
  const brother = makeBridgeActor(0.72, 0.18, 3.96, {
    aim: { img: broAim }, flick: { img: broFlick }, throw: { img: broThrow }, pass: { img: broPass },
  }, 401);

  // Toybox Siblings Interactive Story Cycle (Stand/Aim -> Throw Mini Paper Plane -> Wave -> Smile)
  const springToyOrder = [
    ['stand', 'aim'], ['watch', 'throw'], ['wave', 'pass'], ['wait', 'pass'],
  ];
  let springToyIdx = 0;
  const miniPlane = make3DPaperPlane(H, { scale: 0.42, wingA: '#ffe582', wingB: '#f7c948', keelCol: '#dc9820', edgeCol: '#4d2c12' });
  miniPlane.visible = false;
  group.add(miniPlane);
  const miniArc = { active: false, t: 0, dur: 2.15 };
  const launchOrigin = () => [BRIDGE.x + 1.63, moonBridge.deckY(0.72) + 3.14, BRIDGE.z + 0.24];

  interactables.push({
    id: 'spring_siblings', season: 'spring', kind: 'siblings',
    worldPos: [BRIDGE.x, moonBridge.deckY(0) + 2.4, BRIDGE.z + 0.1],
    hitObjects: [...Object.values(sister.meshes), ...Object.values(brother.meshes)],
    onTrigger: () => {
      springToyIdx = (springToyIdx + 1) % springToyOrder.length;
      const [sp, bp] = springToyOrder[springToyIdx];
      sister.setPose(sp); brother.setPose(bp);
      springAnim.bounce(sister.pivot, 1, 0.09); springAnim.bounce(brother.pivot, 1, 0.11);
      audio.playRingChime(springToyIdx + 1); haptics?.tap();
      const o = launchOrigin();
      if (springToyIdx === 1) {
        miniArc.active = true; miniArc.t = 0; miniPlane.visible = true;
        audio.playLaunchSnap?.(); triggerWindGust(1, BRIDGE.x);
        onBurst(o, { colors: ['#fffdf4', '#ffe588', '#ffd2df'], count: 16, speed: 3.0 });
      } else {
        onBurst([BRIDGE.x, moonBridge.deckY(0) + 2.8, BRIDGE.z + 0.4], { colors: ['#ffd8e4', '#fff7d2', '#ffffff'], count: 12, speed: 2.4 });
      }
    },
  });

  for (const [hx, hz, hw, hh, hc] of [[-22, -30, 24, 4.3, '#6d8350'], [0, -31, 26, 3.6, '#6d8350'], [22, -29, 24, 4.1, '#7fa47e'], [-16, -21, 19, 3.5, '#869c5d'], [16, -21, 19, 3.5, '#85bab0']]) {
    addSp(paintHillCard(H, rnd, hx, hz, hw, hh, hc), true);
  }

  let gustStrength = 0, gustDir = 1, gustCount = 0;
  const triggerWindGust = (dir = 1, originX = 0) => {
    gustStrength = 1.0; gustDir = dir >= 0 ? 1 : -1; gustCount++;
    audio.playWindGust(); haptics?.tap();
    onBurst([originX, 4.2, -4.5], { colors: ['#ffb8ca', '#ffe6ee', '#fffdf8'], count: 28, speed: 4.2 });
    onBurst([originX + 6 * gustDir, 5.0, -7.5], { colors: ['#fffdf8', '#ffd8e4', '#ffe998'], count: 18, speed: 3.8 });
  };

  for (const [idx, [fx, fz, fh, kind]] of [[-15.2, -10.8, 7.2, 'mag'], [-10.0, -12.4, 7.3, 'tulip'], [9.5, -11.4, 7.3, 'tulip'], [16.5, -12.2, 7.2, 'mag'], [23.2, -7.8, 6.8, 'mag']].entries()) {
    const tr = addGroundedProp(H, core, group, popups, kind === 'tulip' ? imgTulip : imgMag, fx, fz, fh, {
      flipX: idx % 2 === 1, yaw: idx % 2 ? -0.08 : 0.08, sinkY: -0.20, shadowW: 3.4, shadowD: 1.25, shadowOpacity: 0.90, foldable: true,
    });
    foldablePopups.push(tr.pop);
    windBendTargets.push({ obj: tr.wrap, x: fx, amp: 0.14 });
    interactables.push({
      id: `spring_tree_${idx}`, season: 'spring', kind: 'tree', worldPos: [fx, fh * 0.55, fz], hitObjects: [tr.card],
      onTrigger: () => { springAnim.bounce(tr.wrap, 1, 0.14); triggerWindGust(fx < 0 ? 1 : -1, fx); },
    });
  }

  for (const [cx, cz, sc] of [[-12.2, 5.8, 0.68], [8.5, 6.2, 0.70], [24.2, 7.4, 0.78]]) {
    clusterLayout(cx, cz, { n: 2, size: 2.3, seed: Math.abs(Math.round(cx * 17)) + 5 }).forEach((c, idx) => {
      if (streamDist(c.x, c.z) < 3.4) return;
      const pts = P2.roughen(P2.shape.mound(rnd, { w: 2.7 * c.scale * sc, h: 1.9 * c.scale * sc, lobes: 7, depth: 0.2 }), rnd);
      const hp = addSp(H.popup(pts, (P) => { P.gradient('#6c8849', '#516934', 0.2); P.felt(0.38); P.marks('dot', { color: idx % 2 ? '#f4c438' : '#e86834', alpha: 0.85, size: 0.12, density: 0.4 }); }, { x: c.x, z: c.z, sway: 0.35 }), true);
      windBendTargets.push({ obj: hp.pivot, x: c.x, amp: 0.18 });
    });
  }

  // 3D Near-Camera Bokeh Foreground Tulips (`z = +7.6..+7.8` at frustum edges, clear of center touch area!)
  for (const [fgX, fgZ, fgH, flip] of [[-7.2, 7.6, 2.70, false], [6.9, 7.8, 2.60, true]]) {
    const fgWrap = new THREE.Group();
    const fgTulip = imageCard(imgTulip, { height: fgH, paper: H.paper, thickness: 0.06, back: 'kraft', flipX: flip, contact: 0, tooth: 0.30, rim: 0, maxPx: 640 });
    fgTulip.position.y = -0.35; fgWrap.add(fgTulip);
    addSp(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.12 : 0.12, sway: 0.32, level: true }), false);
  }

  // Mid-sky Cloud Boats + 1 Near-to-Valley Z-Axis Cloud Sailboat (`z: +9.6 -> -6.8`)
  const cloudBoats = [
    { x0: 9.2, z0: -9.5, z1: -9.5, y0: 4.3, y1: 4.3, h: 4.3, ph: 0.0, boost: 0, rang: false, zLoop: false },
    { x0: 25.5, z0: -12.8, z1: -12.8, y0: 4.1, y1: 4.1, h: 3.9, ph: 1.8, boost: 0, rang: false, zLoop: false },
    { x0: -10.8, z0: 9.6, z1: -6.8, y0: 1.9, y1: 3.3, h: 2.3, ph: 0.8, boost: 0, rang: false, zLoop: true },
  ].map((cb, idx) => {
    const card = imageCard(imgBoat, { height: cb.h, paper: H.paper, thickness: 0.075, back: 'kraft', flipX: idx === 1, tooth: 0.32, contact: 0, rim: 0, maxPx: 1024 });
    card.position.y = cb.y0;
    const wrap = new THREE.Group(); wrap.add(card);
    const pop = addSp(H.popup(null, null, { node: wrap, height: cb.y0 + cb.h, x: cb.x0, z: cb.z0, sway: 0.06, level: true }), false);
    const triggerBoat = () => {
      cb.boost = 2.6; springAnim.bounce(card, 1, 0.15); audio.playShipBell(); haptics?.chime();
      triggerWindGust(1, pop.group.position.x);
    };
    if (!cb.zLoop) interactables.push({ id: `cloud_boat_${idx}`, season: 'spring', kind: 'sailboat', worldPos: [cb.x0, cb.y0 + 1.8, cb.z0], hitObjects: [card], onTrigger: triggerBoat });
    return { ...cb, card, pop, triggerBoat };
  });

  const streamBoats = [
    { mesh: makeOrigamiBoat(H, '#fffdf8', '#ffd8e4', 0.62), z: -6.8, spd: 1.65, lat: -0.30, ph: 0.2 },
    { mesh: makeOrigamiBoat(H, '#fff9eb', '#fffdf8', 0.54), z: 1.2, spd: 1.52, lat: 0.34, ph: 1.8 },
    { mesh: makeOrigamiBoat(H, '#fffdf8', '#cdeff0', 0.56), z: -12.4, spd: 1.62, lat: 0.04, ph: 3.3 },
  ];
  for (const b of streamBoats) group.add(b.mesh);
  const streamHit = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 30), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  streamHit.rotation.x = -Math.PI / 2; streamHit.position.set(BRIDGE.x, 0.12, 0.5); group.add(streamHit);
  interactables.push({
    id: 'spring_stream', season: 'spring', kind: 'stream', worldPos: [BRIDGE.x, 0.2, 4.0], hitObjects: [streamHit],
    onTrigger: () => {
      if (streamBoats.length < 10) {
        const colors = ['#ffd8e4', '#cdeff0', '#ffe99c', '#e6dcf8', '#fbd1b7'];
        const nb = { mesh: makeOrigamiBoat(H, '#fffdf8', colors[streamBoats.length % colors.length], 0.58), z: -7.5, spd: 1.8, lat: (Math.random() - 0.5) * 0.9, ph: Math.random() * 6 };
        group.add(nb.mesh); streamBoats.push(nb);
      }
      audio.playFlap({ size: 0.45, up: true, gain: 0.32, seed: 444 + streamBoats.length }); haptics?.tap();
      onBurst([BRIDGE.x, 0.5, 3.6], { colors: ['#fffdf8', '#ffd2df', '#bceef2'], count: 14, speed: 2.4 });
    },
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 108, wind: [0.92, 0.28] });
  life.fallers({ count: 38, cut: 'petal', colors: ['#f7b7c4', '#fde3e8', '#fff5f7'], size: [0.14, 0.22], fall: [0.42, 0.74], sway: 0.75 });

  const update = (t, dt, state) => {
    springAnim.step(dt);
    gustStrength = Math.max(0, gustStrength - dt * 0.72);
    for (const wb of windBendTargets) {
      const targetLean = -gustDir * gustStrength * wb.amp * (0.7 + 0.3 * Math.sin(t * 7.5 + wb.x * 0.3));
      wb.obj.rotation.z += (targetLean - wb.obj.rotation.z) * Math.min(1, dt * 8.0);
    }

    if (state.mode === 'toybox') {
      const [sp, bp] = springToyOrder[springToyIdx];
      sister.setPose(sp); brother.setPose(bp);
      brother.pivot.rotation.z = Math.sin(t * 1.7 + 0.8) * 0.006;
    } else if (state.mode === 'aim' || state.mode === 'cover') {
      // Keep golden paper plane in Brother's hand during aim pull (ZERO disappearing flash!); lean back softly to wind up!
      sister.setPose('stand'); brother.setPose('aim');
      brother.pivot.rotation.z = (state.aimPull || 0) * 0.068;
    } else if (state.mode === 'flying' && state.flightAge < 1.15) {
      sister.setPose('watch'); brother.setPose('throw');
      brother.pivot.rotation.z = -Math.exp(-state.flightAge * 4.2) * 0.062;
    } else if (state.mode === 'flying' && state.flightAge < 1.75) {
      sister.setPose('watch'); brother.setPose('flick');
      brother.pivot.rotation.z = Math.sin(t * 1.7) * 0.006;
    } else {
      sister.setPose(state.flightAge < 4.2 ? 'wave' : 'wait'); brother.setPose('pass');
      brother.pivot.rotation.z = Math.sin(t * 1.7) * 0.006;
    }
    sister.pivot.scale.set(1, 1 + Math.sin(t * 2.05) * 0.006, 1);
    brother.pivot.scale.set(1, 1 + Math.sin(t * 2.25 + 1.0) * 0.006, 1);

    if (miniArc.active) {
      miniArc.t += dt;
      const u = Math.min(1, miniArc.t / miniArc.dur);
      const o = launchOrigin();
      const px = o[0] + u * 15.5, py = o[1] + Math.sin(u * Math.PI * 0.72) * 3.1 + u * 1.4, pz = o[2] + Math.sin(u * Math.PI) * 1.1;
      miniPlane.position.set(px, py, pz);
      miniPlane.rotation.order = 'YXZ';
      miniPlane.rotation.set(-(0.32 - u * 0.24), Math.PI / 2, Math.sin(u * Math.PI * 2) * 0.28);
      miniPlane.scale.setScalar(0.42 * (u > 0.82 ? Math.max(0.05, (1 - u) / 0.18) : 1));
      if (u >= 1) { miniArc.active = false; miniPlane.visible = false; }
    }

    for (const cb of cloudBoats) {
      if (cb.zLoop) {
        const u = ((t * 0.095 + 0.12) % 1);
        cb.pop.group.position.set(cb.x0 + u * 8.5, 0.02, cb.z0 + (cb.z1 - cb.z0) * u);
        cb.card.position.y = cb.y0 + (cb.y1 - cb.y0) * u + Math.sin(t * 1.3 + cb.ph) * 0.15;
        continue;
      }
      if (cb.boost > 0) cb.boost = Math.max(0, cb.boost - dt * 1.3);
      cb.pop.group.position.x = cb.x0 + Math.sin(t * 0.24 + cb.ph) * 2.2 + cb.boost * 1.25;
      cb.card.position.y = cb.y0 + Math.sin(t * 1.3 + cb.ph) * 0.20;
      cb.card.rotation.z = Math.sin(t * 1.5 + cb.ph) * (0.03 + cb.boost * 0.04);
      if (state.mode === 'flying' && !cb.rang && Math.hypot(state.planePos[0] - cb.pop.group.position.x, state.planePos[1] - (cb.y0 + 1.6)) < 5.6) {
        cb.rang = true; cb.triggerBoat();
      }
    }
    const boatMul = 1 + gustStrength * 2.2;
    for (const b of streamBoats) {
      b.z += dt * b.spd * boatMul; if (b.z > 12.5) b.z = -15.5;
      const bx = streamX(b.z) + b.lat + Math.sin(t * 1.6 + b.ph) * 0.12;
      const dx = streamX(b.z + 0.4) - streamX(b.z - 0.4);
      b.mesh.position.set(bx, 0.06 + Math.sin(t * 2.8 + b.ph) * 0.025, b.z);
      b.mesh.rotation.set(Math.sin(t * 2.4 + b.ph) * 0.05, Math.atan2(dx, 0.8), Math.cos(t * 2.1 + b.ph) * 0.06);
    }
  };

  const reset = () => { for (const cb of cloudBoats) { cb.rang = false; cb.boost = 0; } gustStrength = 0; springToyIdx = 0; miniArc.active = false; miniPlane.visible = false; };
  return {
    group, life, popups, foldablePopups, interactables, triggerWindGust, update, reset,
    getLaunchOrigin: launchOrigin,
    getGustCount: () => gustCount,
    getBoatCount: () => streamBoats.length,
    getToyPoseIdx: () => springToyIdx,
  };
}
