// papercraft_film / play / play_act_summer.js
// Interactive Summer Stage (offsetX = 52): Grounded Sea-Foam Base Jellyfish/Corals, 3D Bokeh Foreground,
// Depth-Aware Sea (Flying Fish vs. Giant Blue Whale + Sibling Sync Reaction) & Hold-to-Listen Pink Conch.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { paintHillCard, createSpringRunner } from './play_world_helpers.js?v=46';

const shoreZ = (x) => -2.1 + Math.sin(x * 0.11 + 0.4) * 0.48 + Math.cos(x * 0.23) * 0.24;

export async function buildPlaySummer(H, core, { onBurst, audio, haptics }) {
  const V = '?v=49';
  const [sIdle, sListen, sShare, sLaugh, imgJelly, imgCoral, imgConch, imgMoon, imgFish, imgStar, imgWhale] = await Promise.all([
    core.loadImage(`./assets/poses/summer_bench_1_idle.webp${V}`),
    core.loadImage(`./assets/poses/summer_bench_2_listen.webp${V}`),
    core.loadImage(`./assets/poses/summer_bench_3_share.webp${V}`),
    core.loadImage(`./assets/poses/summer_bench_4_laugh.webp${V}`),
    core.loadImage(`./assets/props/summer_jellyfish_tree.webp${V}`),
    core.loadImage(`./assets/props/summer_coral.webp${V}`),
    core.loadImage(`./assets/props/summer_conch.webp${V}`),
    core.loadImage(`./assets/props/summer_crescent_moon.webp${V}`),
    core.loadImage(`./assets/props/summer_flying_fish.webp${V}`),
    core.loadImage(`./assets/props/summer_starfish.webp${V}`),
    core.loadImage(`./assets/props/summer_whale.webp${V}`),
  ]);

  const { THREE } = H;
  const S_OFF = core.ACT_STRIDE_X;
  const springAnim = createSpringRunner();
  const group = new THREE.Group(); group.name = 'play_summer'; group.position.x = S_OFF; H.scene.add(group);
  const popups = [], interactables = [];
  const addSu = (h) => { h.noFoldSquash = true; h.reset(1); group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(2042);

  group.add(core.createSeasonGround(H, { baseColor: '#f5ebd2', ppu: 17, seed: 2042, deckleLeft: true, deckleColor: '#fcf6e6', liftY: 0.008 }, ({ bounds, washes, torn, line }) => {
    const gx0 = bounds.x0 - 2, gx1 = bounds.x1 + 2;
    washes(['#fbf4df', '#ede0be', '#e6d6ae']);
    const bandPoly = (zTopFn, zBotFn) => {
      const top = [], bot = [];
      for (let x = gx0; x <= gx1; x += 2.4) { top.push([x, zTopFn(x)]); bot.push([x, zBotFn(x)]); }
      return [...top, ...bot.reverse()];
    };
    torn(bandPoly(() => -52, (x) => -22.5 + Math.sin(x * 0.08) * 0.7), '#235f91', 'rgba(30,82,126,0.35)');
    torn(bandPoly((x) => -23.4 + Math.sin(x * 0.08) * 0.7, (x) => -11.0 + Math.sin(x * 0.12) * 0.6), '#2f8eb0', 'rgba(235,248,252,0.45)');
    torn(bandPoly((x) => -11.8 + Math.sin(x * 0.12) * 0.6, shoreZ), '#4fc2ba', 'rgba(255,250,238,0.88)');
    for (let i = 0; i < 24; i++) {
      const wz = -3.4 - rnd() * 26, cx = (rnd() - 0.5) * 52, len = 4.5 + rnd() * 7.5;
      line([[cx - len / 2, wz], [cx, wz + 0.25], [cx + len / 2, wz]], 0.18, 'rgba(255,252,242,0.78)');
    }
    const foamPts = []; for (let x = gx0; x <= gx1; x += 2.0) foamPts.push([x, shoreZ(x) + 0.06]);
    line(foamPts, 0.34, 'rgba(255,250,240,0.86)');
  }));

  for (const [hx, hz, hw, hh, hc] of [[-22, -28, 22, 3.8, '#5ea9ad'], [-4, -29, 22, 2.7, '#78c2bf'], [16, -28, 22, 3.3, '#9ad6cf']]) {
    addSu(paintHillCard(H, rnd, hx, hz, hw, hh, hc, 2, '#f7f1d8'));
  }
  const moonCard = imageCard(imgMoon, { height: 6.0, paper: H.paper, rim: 0, back: 'kraft', contact: 0.04, tooth: 0.34, maxPx: 1024 });
  moonCard.position.y = -0.5;
  const moonWrap = new THREE.Group(); moonWrap.add(moonCard);
  addSu(H.popup(null, null, { node: moonWrap, height: 6.0, x: 9.2, z: -29.5, yaw: -0.06, level: true, sway: 0.03 }));

  const makeSeaFoamBase = (rx, ry, seed) => {
    const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: 0, rx, ry, lobes: 8, depth: 0.16, n: 40 }), rnd);
    const card = makeCard(pts, {
      paper: H.paper, thickness: 0.02, edgeWidth: 0.02, seed, back: 'mirror', folds: [],
      paint: (P) => { P.gradient('#ffffff', '#d8f4f6', 0.3); P.felt(0.22); },
    });
    card.rotation.x = -Math.PI / 2; card.position.y = 0.032;
    return card;
  };

  // Siblings on bench with deep contact shadow
  const benchRoot = new THREE.Group(), benchPivot = new THREE.Group();
  const bSh = core.makeGroundShadowMesh(THREE, 6.3, 1.45, 0.90);
  bSh.position.set(0, 0.022, 0.05);
  benchRoot.add(bSh, benchPivot);
  const benchOrder = ['idle', 'listen', 'share', 'laugh'];
  const benchMeshes = {};
  for (const [k, img] of [['idle', sIdle], ['listen', sListen], ['share', sShare], ['laugh', sLaugh]]) {
    const m = imageCard(img, { height: 4.65, paper: H.paper, thickness: 0.085, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', maxPx: 1152 });
    m.visible = k === 'idle'; benchPivot.add(m); benchMeshes[k] = m;
  }
  addSu(H.popup(null, null, { node: benchRoot, height: 4.65, x: 0.45, z: 0.85, level: true, sway: 0 }));
  let benchPoseIdx = 0;
  const setBenchPose = (poseName) => {
    benchPoseIdx = Math.max(0, benchOrder.indexOf(poseName));
    for (const [k, m] of Object.entries(benchMeshes)) m.visible = (k === poseName);
  };
  interactables.push({
    id: 'summer_siblings', season: 'summer', kind: 'siblings', worldPos: [S_OFF + 0.45, 2.3, 0.85], hitObjects: Object.values(benchMeshes),
    onTrigger: () => {
      benchPoseIdx = benchPoseIdx === 3 ? 1 : 3;
      setBenchPose(benchOrder[benchPoseIdx]);
      springAnim.bounce(benchPivot, 1, 0.10); audio.playRingChime(5); haptics?.tap();
    },
  });

  // Giant Breaching Blue Whale
  const WHALE_H = 6.2, WHALE_Z = -13.2;
  const whaleCard = imageCard(imgWhale, { height: WHALE_H, paper: H.paper, thickness: 0.08, rim: 0, contact: 0, tooth: 0.34, back: 'mirror', maxPx: 1280 });
  whaleCard.position.y = -WHALE_H * 0.48;
  const whaleGroup = new THREE.Group(); whaleGroup.add(whaleCard); whaleGroup.visible = false; group.add(whaleGroup);
  const foamRing = makeSeaFoamBase(3.1, 1.0, 744);
  foamRing.visible = false; group.add(foamRing);
  const splashDrops = Array.from({ length: 14 }, (_, i) => {
    const dm = makeCard([[0, -0.18], [0.14, -0.04], [0, 0.25], [-0.14, -0.04]], {
      paper: H.paper, thickness: 0.02, edgeWidth: 0.02, seed: 760 + i, back: 'mirror', folds: [],
      paint: (P) => { P.fill(i % 3 === 0 ? '#bceef2' : '#fffdf8'); P.felt(0.2); },
    });
    dm.visible = false; group.add(dm);
    const ang = -1.15 + (i / 13) * 2.3;
    return { mesh: dm, vx: Math.sin(ang) * (2.4 + (i % 3) * 0.7), vy: 3.2 + Math.cos(ang) * 1.8, vz: ((i % 2) - 0.5) * 0.9 };
  });

  let whaleTimer = -1;
  const triggerWhale = () => {
    if (whaleTimer >= 0 && whaleTimer < 2.2) return;
    whaleTimer = 0; audio.playWhaleSplash(); haptics?.whale();
    setBenchPose('listen');
    onBurst([S_OFF - 5.5, 2.2, WHALE_Z + 1.0], { colors: ['#ffffff', '#c8f5f8', '#7cd9e6'], count: 24, speed: 4.2 });
  };

  const deepSeaHit = new THREE.Mesh(new THREE.PlaneGeometry(36, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  deepSeaHit.rotation.x = -Math.PI / 2; deepSeaHit.position.set(0, 0.15, -17.5); group.add(deepSeaHit);
  interactables.push({ id: 'summer_sea', season: 'summer', kind: 'whale', worldPos: [S_OFF - 4.0, 1.4, -14.5], hitObjects: [deepSeaHit, whaleCard], onTrigger: triggerWhale });

  let fishBoost = 0;
  const shallowHit = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  shallowHit.rotation.x = -Math.PI / 2; shallowHit.position.set(0, 0.16, -6.2); group.add(shallowHit);
  interactables.push({
    id: 'summer_shallow', season: 'summer', kind: 'shallow_sea', worldPos: [S_OFF + 3.0, 0.4, -6.2], hitObjects: [shallowHit],
    onTrigger: () => {
      fishBoost = 1.0; audio.playRingChime(3); haptics?.tap();
      onBurst([S_OFF + 2.5, 1.2, -5.8], { colors: ['#fffdf8', '#bceef2', '#82d8e4'], count: 16, speed: 3.0 });
    },
  });

  // Sunk Jellyfish trees (`y = -0.22`) & Corals (`y = -0.22`) seated cleanly in white sea-foam rings!
  for (const [idx, [jx, jz, jh, flipX]] of [[-12.6, -7.8, 6.6, false], [10.4, -6.8, 6.2, true]].entries()) {
    const wrap = new THREE.Group();
    const card = imageCard(imgJelly, { height: jh, paper: H.paper, rim: 0, back: 'mirror', contact: 0.14, tooth: 0.34, flipX, maxPx: 1024 });
    card.position.y = -0.22;
    wrap.add(makeSeaFoamBase(1.65, 0.65, 620 + idx), card);
    addSu(H.popup(null, null, { node: wrap, height: jh, x: jx, z: jz, yaw: flipX ? -0.12 : 0.12, sway: 0.22, level: true }));
  }
  for (const [idx, [cx, cz, ch, flipX]] of [[-10.2, -4.2, 4.1, false], [11.2, -9.2, 3.8, true], [-21.0, -6.2, 3.9, false]].entries()) {
    const wrap = new THREE.Group();
    const card = imageCard(imgCoral, { height: ch, paper: H.paper, rim: 0, back: 'kraft', contact: 0.14, tooth: 0.34, flipX, maxPx: 1024 });
    card.position.y = -0.22;
    wrap.add(makeSeaFoamBase(1.15, 0.52, 640 + idx), card);
    addSu(H.popup(null, null, { node: wrap, height: ch, x: cx, z: cz, yaw: flipX ? -0.10 : 0.12, sway: 0.12, level: true }));
  }

  // Hold-to-Listen Pink Conches sunk `-0.14` with contact shadows & luminous tide ripples
  const conchRings = Array.from({ length: 3 }, (_, i) => {
    const rMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 32),
      new THREE.MeshBasicMaterial({ color: '#ffdfe8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    rMesh.rotation.x = -Math.PI / 2; rMesh.position.set(-6.8, 0.06, -0.3); group.add(rMesh);
    return { mesh: rMesh, ph: i / 3 };
  });
  let conchHolding = false, conchHoldT = 0, conchActiveX = -6.8;

  for (const [idx, [sx, sz, sh, flipX]] of [[-6.8, -0.3, 2.60, false], [8.0, -1.4, 2.80, true]].entries()) {
    const wrap = new THREE.Group();
    const shMesh = core.makeGroundShadowMesh(THREE, 2.1, 0.85, 0.82); shMesh.position.y = 0.018;
    const card = imageCard(imgConch, { height: sh, paper: H.paper, rim: 0, back: 'kraft', contact: 0.14, tooth: 0.34, flipX, maxPx: 1024 });
    card.position.y = -0.14; wrap.add(shMesh, card);
    addSu(H.popup(null, null, { node: wrap, height: sh, x: sx, z: sz, yaw: flipX ? -0.14 : 0.16, sway: 0.08, level: true }));
    interactables.push({
      id: `summer_conch_${idx}`, season: 'summer', kind: 'conch', holdable: true, worldPos: [S_OFF + sx, sh * 0.5, sz], hitObjects: [card],
      onHoldStart: () => {
        conchHolding = true; conchActiveX = sx;
        for (const cr of conchRings) cr.mesh.position.set(sx, 0.06, sz);
        audio.startConchHold(); haptics?.tap(); setBenchPose('share'); springAnim.bounce(wrap, 1, 0.14);
      },
      onHoldEnd: () => { conchHolding = false; audio.stopConchHold(); },
      onTrigger: () => { springAnim.bounce(wrap, 1, 0.16); audio.playConchOcean(0.65); haptics?.tap(); setBenchPose('listen'); },
    });
  }

  // 3D Near-Camera Bokeh Foreground: Left Coral & Right Conch (`z = +7.6..+7.8`, clear of UI!)
  for (const [fgX, fgZ, fgH, img, flip] of [[-6.9, 7.6, 2.30, imgCoral, false], [6.8, 7.8, 1.90, imgConch, true]]) {
    const fgWrap = new THREE.Group();
    const fgCard = imageCard(img, { height: fgH, paper: H.paper, rim: 0, back: 'kraft', contact: 0, tooth: 0.30, flipX: flip, maxPx: 640 });
    fgCard.position.y = -0.28; fgWrap.add(fgCard);
    addSu(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.14 : 0.14, sway: 0.20, level: true }));
  }

  const starCard = imageCard(imgStar, { height: 1.05, paper: H.paper, rim: 0, back: 'kraft', contact: 0.08, tooth: 0.34, maxPx: 512 });
  starCard.rotation.x = -0.82;
  addSu(H.popup(null, null, { node: starCard, height: 1.05, x: -4.45, z: 3.15, yaw: 0.14, level: true, sway: 0 }));

  const flyingFish = [[-8.2, -6.4, 0.80, 1, 0.2, 3.6], [7.4, -6.8, 0.80, -1, 0.8, 3.7], [-2.5, -5.6, 0.72, 1, 1.8, 3.2], [3.2, -6.0, 0.74, -1, 2.5, 3.4]].map(([fx, fz, fh, dir, ph, per]) => {
    const fm = imageCard(imgFish, { height: fh, paper: H.paper, thickness: 0.03, rim: 0, back: 'mirror', flipX: dir < 0, contact: 0, tooth: 0.28, maxPx: 512 });
    const fg = new THREE.Group(); fg.add(fm); group.add(fg); return { group: fg, x0: fx, z0: fz, dir, ph, per };
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 208, wind: [0.85, 0.18] });
  life.motes({ count: 32, colors: ['#fffbe6', '#c8f5f0', '#ffe99c'], size: [0.032, 0.056], speed: [0.16, 0.34], height: [0.35, 3.2], rise: 0.10, glow: 1.05 });

  const update = (t, dt) => {
    springAnim.step(dt);
    benchPivot.scale.set(1, 1 + Math.sin(t * 2.1) * 0.006, 1);
    fishBoost = Math.max(0, fishBoost - dt * 0.65);

    if (conchHolding) {
      conchHoldT = Math.min(1, conchHoldT + dt * 2.2);
      if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) haptics?.holdTick();
    } else conchHoldT = Math.max(0, conchHoldT - dt * 2.4);
    for (const cr of conchRings) {
      const cyc = (t * 0.55 + cr.ph) % 1;
      cr.mesh.scale.setScalar(0.8 + cyc * 3.8);
      cr.mesh.material.opacity = conchHoldT * (1 - cyc) * 0.62;
    }

    if (whaleTimer >= 0) {
      whaleTimer += dt; const dur = 4.2;
      if (whaleTimer > 1.7 && benchPoseIdx !== 3) setBenchPose('laugh');
      if (whaleTimer <= dur) {
        const u = whaleTimer / dur;
        whaleGroup.visible = true;
        whaleGroup.position.set(-8.8 + 5.8 * u, -3.4 + 6.2 * Math.sin(u * Math.PI), WHALE_Z);
        whaleGroup.rotation.set(0, 0.08, 0.34 - 0.94 * u);
        const fAmp = Math.max(Math.exp(-(((u - 0.15) / 0.14) ** 2)), Math.exp(-(((u - 0.85) / 0.14) ** 2)));
        foamRing.visible = fAmp > 0.06; foamRing.position.set(u < 0.5 ? -7.6 : -3.8, 0.05, WHALE_Z + 0.6); foamRing.scale.setScalar(0.55 + (1 - fAmp) * 0.75);
        const bx = u < 0.52 ? -7.5 : -3.8, bdt = u < 0.52 ? whaleTimer - 0.22 : whaleTimer - 3.2;
        for (const sp of splashDrops) {
          if (bdt > 0 && bdt < 1.25) {
            sp.mesh.visible = true; sp.mesh.position.set(bx + sp.vx * bdt, 0.2 + sp.vy * bdt - 3.8 * bdt * bdt, WHALE_Z + 0.8 + sp.vz * bdt);
            sp.mesh.scale.setScalar(Math.max(0.05, 1 - bdt / 1.25));
          } else sp.mesh.visible = false;
        }
      } else { whaleTimer = -1; whaleGroup.visible = false; foamRing.visible = false; for (const sp of splashDrops) sp.mesh.visible = false; }
    }
    const fishArcH = 2.4 + fishBoost * 1.65;
    for (const f of flyingFish) {
      const u = ((t * (1 + fishBoost * 0.8) + f.ph) % f.per) / f.per; f.group.visible = u > 0.06 && u < 0.94;
      f.group.position.set(f.x0 + f.dir * (u - 0.5) * 3.8, 0.45 + 4 * u * (1 - u) * fishArcH, f.z0 + (u - 0.5) * 2.0);
    }
  };

  const reset = () => { whaleTimer = -1; whaleGroup.visible = false; foamRing.visible = false; conchHolding = false; conchHoldT = 0; setBenchPose('idle'); };
  return {
    group, life, popups, interactables, triggerWhale, setBenchPose, update, reset,
    isWhaleActive: () => whaleTimer >= 0,
    getConchFocus: () => ({ active: conchHoldT > 0.02, weight: conchHoldT, offsetX: conchActiveX * 0.45 }),
    getBenchPose: () => benchOrder[benchPoseIdx],
  };
}
