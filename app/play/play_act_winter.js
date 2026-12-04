// papercraft_film / play / play_act_winter.js
// Interactive Winter Stage (offsetX = 156): Velvet Curtains, Christmas Treetop Star Finale,
// 8 Ordered F#-Major Constellation-Drawing Stars & Wind-Up Golden Gears Auto-Playing a Music-Box Melody!
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { paintHillCard, createSpringRunner } from './play_world_helpers.js?v=46';

const TREE_X = -3.45, TREE_Z = -0.35, TREE_H = 6.95;
const STAR_LOCAL_Y = +(TREE_H * 0.9132).toFixed(3);
const HERO_X = 1.85, HERO_Z = 0.95, HERO_H = 5.15;

// Gentle 12-note F#-Major music-box phrase indexing the 8 sky stars (0..7)
const AUTO_MELODY = [0, 2, 4, 5, 4, 2, 3, 5, 6, 7, 5, 4];

function makeStarPts(rOut, rIn = rOut * 0.45) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function makeTreeGlowCanvas(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data, yCut = Math.floor(h * 0.16);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2], a = d[i + 3];
      const v = (y > yCut && a > 128 && r > 215 && gr > 175 && b < 158) ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  return c;
}

function makeTreetopStar(H) {
  const { THREE } = H, g = new THREE.Group();
  const hc = document.createElement('canvas'); hc.width = hc.height = 128;
  const hg = hc.getContext('2d'), gr = hg.createRadialGradient(64, 64, 2, 64, 64, 60);
  gr.addColorStop(0, 'rgba(255,246,190,0.96)'); gr.addColorStop(0.4, 'rgba(255,212,92,0.54)');
  gr.addColorStop(0.75, 'rgba(255,186,60,0.14)'); gr.addColorStop(1, 'rgba(255,180,50,0)');
  hg.fillStyle = gr; hg.fillRect(0, 0, 128, 128);
  const haloMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.25 });
  const halo = new THREE.Sprite(haloMat); halo.scale.set(2.0, 2.0, 1); halo.position.z = -0.02;
  const starCard = makeCard(makeStarPts(0.62, 0.28), {
    paper: H.paper, seed: 432, thickness: 0.06, edgeWidth: 0.05, edgeColor: '#f7f0e0', ink: '#3d2817',
    back: 'mirror', folds: [], glowColor: '#ffe27a', glow: 0.35,
    paint: (P) => { P.gradient('#ffe985', '#d49422', 0.35); P.felt(0.26); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, 0.56, 0, Math.PI * 2); gc.fill(); }); },
  });
  g.add(halo, starCard);
  return {
    group: g, starCard,
    setState: (glowV, haloOp, haloSc) => { starCard.userData.setGlow?.(glowV); haloMat.opacity = haloOp; halo.scale.set(haloSc, haloSc, 1); },
  };
}

export async function buildPlayWinter(H, core, { onBurst, audio, haptics, winterLamps } = {}) {
  const V = '?v=45';
  const [wArrive, wLight, wWonder, wFinale, imgTree, imgGear, imgCurtL, imgCurtR] = await Promise.all([
    core.loadImage(`./assets/poses/winter_1_arrive.webp${V}`),
    core.loadImage(`./assets/poses/winter_2_light_tree.webp${V}`),
    core.loadImage(`./assets/poses/winter_3_wonder.webp${V}`),
    core.loadImage(`./assets/poses/winter_4_finale.webp${V}`),
    core.loadImage(`./assets/props/winter_christmas_tree.webp${V}`),
    core.loadImage(`./assets/props/winter_gold_gear.webp${V}`),
    core.loadImage(`./assets/props/winter_curtain_left.webp${V}`),
    core.loadImage(`./assets/props/winter_curtain_right.webp${V}`),
  ]);

  const { THREE } = H;
  const W_OFF = core.ACT_STRIDE_X * 3;
  const springAnim = createSpringRunner();
  const group = new THREE.Group(); group.name = 'play_winter'; group.position.x = W_OFF; H.scene.add(group);
  const popups = [], interactables = [];
  const addWi = (h) => { h.noFoldSquash = true; h.reset(1); group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(404);

  group.add(core.createSeasonGround(H, { baseColor: '#121d46', ppu: 17, seed: 404, deckleLeft: true, deckleColor: '#d8c8a6', liftY: 0.024 }, ({ g, ppu, X, Z, drifts }) => {
    for (const [px, pz, rx, rz, a] of [[HERO_X, HERO_Z, 4.8, 2.8, 0.56], [TREE_X, TREE_Z, 4.8, 2.9, 0.50]]) {
      g.save(); g.translate(X(px), Z(pz)); g.scale(1, rz / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx * ppu);
      gr.addColorStop(0, `rgba(255,224,145,${a})`); gr.addColorStop(1, 'rgba(232,168,72,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * ppu, 0, Math.PI * 2); g.fill(); g.restore();
    }
    const cLines = [[[-8.2, 1.8], [-6.6, 2.9], [-4.8, 2.1], [-3.8, 3.6]], [[4.9, 1.8], [6.7, 2.9], [8.3, 2.0], [9.1, 3.7]]];
    g.strokeStyle = 'rgba(248,208,96,0.78)'; g.lineWidth = 0.06 * ppu;
    for (const cl of cLines) {
      g.beginPath(); cl.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke();
      for (const [x, z] of cl) { g.fillStyle = '#fff0b2'; g.beginPath(); g.arc(X(x), Z(z), 0.11 * ppu, 0, Math.PI * 2); g.fill(); }
    }
    drifts((x, y) => { g.fillStyle = 'rgba(255,228,145,0.65)'; g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill(); }, { n: 1800, inside: 0.25, outside: 0.05 });
  }));

  for (const [hx, hz, hw, hh, hc] of [[-20, -21.5, 22, 4.6, '#232056'], [4, -22, 24, 4.3, '#232056'], [21, -21, 21, 4.6, '#232056'], [-12, -14.2, 20, 3.6, '#312e6e'], [12, -14.5, 21, 3.8, '#312e6e']]) {
    addWi(paintHillCard(H, rnd, hx, hz, hw, hh, hc, 2, '#e5d2a4'));
  }

  const curtL = imageCard(imgCurtL, { height: 17.0, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#3a1418', tooth: 0.32, contact: 0.1, rim: 0, maxPx: 1024 });
  const curtR = imageCard(imgCurtR, { height: 17.0, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#3a1418', tooth: 0.32, contact: 0.1, rim: 0, maxPx: 1024 });
  curtL.position.y = -0.45; curtR.position.y = -0.45;
  const wL = new THREE.Group(); wL.add(curtL); const wR = new THREE.Group(); wR.add(curtR);
  addWi(H.popup(null, null, { node: wL, height: 16.5, x: -12.6, z: 3.1, yaw: 0.07, sway: 0, level: true }));
  addWi(H.popup(null, null, { node: wR, height: 16.5, x: 12.6, z: 3.1, yaw: -0.07, sway: 0, level: true }));

  const treeNode = imageCard(imgTree, {
    height: TREE_H, cross: false, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#f7f0e0',
    tooth: 0.32, contact: 0.14, rim: 0, glow: makeTreeGlowCanvas(imgTree), glowColor: '#ffe082', glowIntensity: 0.12, maxPx: 1024,
  });
  treeNode.position.y = -0.14;
  H.glowing(treeNode);
  const treeWrap = new THREE.Group();
  const treeSh = core.makeGroundShadowMesh(THREE, 4.2, 1.5, 0.88); treeSh.position.set(0, 0.022, 0.04);
  treeWrap.add(treeSh, treeNode);
  const treePop = addWi(H.popup(null, null, { node: treeWrap, height: TREE_H, x: TREE_X, z: TREE_Z, yaw: 0.06, sway: 0.08, level: true }));
  const treetopStar = makeTreetopStar(H);
  treetopStar.group.position.set(0, STAR_LOCAL_Y - 0.14, 0.24);
  treePop.pivot.add(treetopStar.group);

  const treeLampLow = winterLamps ? winterLamps.treeLampLow : (H.lamp(TREE_X + W_OFF + 0.3, 2.2, TREE_Z + 1.35, 0.20, 9.5) - 1);
  if (!winterLamps) H.lamp(HERO_X + W_OFF - 0.3, 3.1, HERO_Z + 1.95, 0.56, 12.0);
  const starLampIdx = winterLamps ? winterLamps.starLampIdx : (H.lamp(TREE_X + W_OFF, STAR_LOCAL_Y, TREE_Z + 0.95, 0.25, 19.0) - 1);

  const wiOrder = ['arrive', 'light_tree', 'wonder', 'finale'];
  let wiPoseIdx = 0;
  const wiRoot = new THREE.Group(), wiPivot = new THREE.Group(); wiRoot.add(wiPivot);
  const wiMeshes = {};
  for (const [k, img] of [['arrive', wArrive], ['light_tree', wLight], ['wonder', wWonder], ['finale', wFinale]]) {
    const m = imageCard(img, { height: HERO_H, paper: H.paper, thickness: 0.075, back: 'mirror', edgeColor: '#f7f0e0', tooth: 0.3, contact: 0.14, rim: 0, maxPx: 1024 });
    m.visible = k === 'arrive'; wiPivot.add(m); wiMeshes[k] = m;
  }
  addWi(H.popup(null, null, { node: wiRoot, height: HERO_H, x: HERO_X, z: HERO_Z, sway: 0, level: true }));
  const setPose = (name) => {
    wiPoseIdx = Math.max(0, wiOrder.indexOf(name));
    for (const [k, m] of Object.entries(wiMeshes)) m.visible = (k === name);
  };

  // Dynamic Glowing 3D Constellation Threads connecting played stars!
  const MAX_CONST_VERTS = 16;
  const constPos = new Float32Array(MAX_CONST_VERTS * 3);
  const constGeo = new THREE.BufferGeometry();
  constGeo.setAttribute('position', new THREE.BufferAttribute(constPos, 3));
  constGeo.setDrawRange(0, 0);
  const constMat = new THREE.LineBasicMaterial({ color: '#ffea9a', transparent: true, opacity: 0.82 });
  const constLine = new THREE.Line(constGeo, constMat);
  group.add(constLine);
  const constPoints = [];
  const pushConstellationStar = (sx, sy, sz) => {
    constPoints.push([sx, sy, sz + 0.08]);
    if (constPoints.length > MAX_CONST_VERTS) constPoints.shift();
    for (let i = 0; i < constPoints.length; i++) {
      constPos[i * 3] = constPoints[i][0]; constPos[i * 3 + 1] = constPoints[i][1]; constPos[i * 3 + 2] = constPoints[i][2];
    }
    constGeo.attributes.position.needsUpdate = true;
    constGeo.setDrawRange(0, constPoints.length);
  };

  // 8 Ordered F#-Major Sky Stars (Left -> Right pitch scale!)
  const starSpecs = [
    [-8.6, 5.4, -1.6, 0.42, 78], [-6.8, 3.8, -0.8, 0.38, 80], [-5.2, 6.2, -1.4, 0.40, 82], [-1.0, 5.6, -1.4, 0.42, 85],
    [1.8, 6.4, -1.2, 0.40, 87], [4.8, 5.4, -1.0, 0.42, 90], [7.2, 4.4, 0.6, 0.40, 94], [8.8, 6.0, -1.5, 0.44, 97],
  ];
  const floatStars = starSpecs.map(([sx, sy, sz, sr, midi], idx) => {
    const sCard = makeCard(makeStarPts(sr, sr * 0.46), {
      paper: H.paper, seed: 800 + idx, thickness: 0.045, edgeWidth: 0.035, edgeColor: '#f7f0e0', back: 'mirror', folds: [],
      glowColor: '#ffe07a', glow: 0.45,
      paint: (P) => { P.gradient('#ffe985', '#d49422', 0.36); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, sr * 0.5, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(sCard);
    const wrap = new THREE.Group(); sCard.position.y = sy; wrap.add(sCard);
    addWi(H.popup(null, null, { node: wrap, height: sy + sr, x: sx, z: sz, yaw: 0, sway: 0.12, level: true }));
    const fs = { mesh: sCard, sx, baseY: sy, sz, midi, ph: idx * 1.1, flash: 0 };
    const playStar = (withHaptic = true) => {
      fs.flash = 1.0; springAnim.bounce(sCard, 1, 0.42);
      audio.playMusicBoxNote(midi, sx / 10);
      if (withHaptic) haptics?.chime();
      pushConstellationStar(sx, sy, sz);
      onBurst([W_OFF + sx, sy, sz + 0.4], { colors: ['#fff8cc', '#ffe066', '#b8d4ff'], count: 14, speed: 3.1 });
    };
    fs.playStar = playStar;
    interactables.push({ id: `winter_star_${idx}`, season: 'winter', kind: 'music_star', midi, worldPos: [W_OFF + sx, sy, sz], hitObjects: [sCard], onTrigger: () => playStar(true) });
    return fs;
  });

  // Wind-Up Golden Gears -> auto-play F#-Major 《四季星愿》 music-box melody!
  let windUpSec = 0, melodyTimer = 0, melodyIdx = 0, autoNotesPlayed = 0;
  const gearSpins = [];
  [[6.6, -16.8, 2.8, 5.4, -0.14], [-10.2, -17.4, 2.5, 4.7, 0.17]].forEach(([gx, gz, hy, gh, om], idx) => {
    const gc = imageCard(imgGear, { height: gh, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#f7f0e0', tooth: 0.32, contact: 0, rim: 0, maxPx: 768 });
    gc.position.y = -gh / 2;
    const sp = new THREE.Group(); sp.position.set(0, hy, 0); sp.add(gc);
    const gr = new THREE.Group(); gr.add(sp);
    addWi(H.popup(null, null, { node: gr, height: hy + gh / 2, x: gx, z: gz, sway: 0, level: true }));
    const gState = { pivot: sp, omega: om }; gearSpins.push(gState);
    interactables.push({
      id: `winter_gear_${idx}`, season: 'winter', kind: 'music_gear', worldPos: [W_OFF + gx, hy, gz], hitObjects: [gc],
      onTrigger: () => {
        windUpSec = Math.min(9.0, windUpSec + 4.8);
        melodyTimer = 0.05;
        springAnim.bounce(sp, 1, 0.12); audio.playGearClick(); haptics?.tap();
        onBurst([W_OFF + gx, hy, gz + 1.2], { colors: ['#ffe985', '#ffcb52', '#fff8d4'], count: 14, speed: 2.8 });
      },
    });
  });

  let starIgnited = false, starFlash = 0;
  const igniteChristmasStar = (fromFlight = true) => {
    starIgnited = true; starFlash = 1.0; setPose(fromFlight ? 'finale' : 'wonder');
    springAnim.bounce(treetopStar.group, 1.08, 0.32);
    if (fromFlight) { audio.playStarFinale(); haptics?.finale(); }
    else { audio.playMusicBoxNote(102, 0); haptics?.chime(); }
    onBurst([W_OFF + TREE_X, STAR_LOCAL_Y, TREE_Z + 0.5], { colors: ['#fff7c4', '#ffd354', '#ffab36', '#ffffff'], count: 44, speed: 5.5 });
    onBurst([W_OFF + HERO_X, 5.2, HERO_Z + 0.5], { colors: ['#fff6c4', '#ffe278', '#b8d8ff'], count: 28, speed: 4.5 });
  };
  interactables.push({ id: 'winter_treetop_star', season: 'winter', kind: 'music_star', midi: 102, worldPos: [W_OFF + TREE_X, STAR_LOCAL_Y, TREE_Z + 0.25], hitObjects: [treetopStar.starCard, treeNode], onTrigger: () => igniteChristmasStar(false) });
  interactables.push({
    id: 'winter_siblings', season: 'winter', kind: 'siblings', worldPos: [W_OFF + HERO_X, 2.5, HERO_Z], hitObjects: Object.values(wiMeshes),
    onTrigger: () => {
      wiPoseIdx = (wiPoseIdx + 1) % wiOrder.length;
      const next = wiOrder[wiPoseIdx];
      setPose(next);
      springAnim.bounce(wiPivot, 1, 0.10);
      haptics?.tap();
      if (next === 'light_tree') {
        starFlash = 0.75; audio.playMusicBoxNote(90, 0.2);
        onBurst([W_OFF + HERO_X, 4.4, HERO_Z + 0.4], { colors: ['#fff4be', '#ffe066', '#ffffff'], count: 16, speed: 3.2 });
      } else if (next === 'wonder') {
        floatStars[(constPoints.length + 3) % floatStars.length].playStar(true);
      } else if (next === 'finale') {
        igniteChristmasStar(false); setPose('finale');
      } else {
        audio.playMusicBoxNote(78, 0.2);
        onBurst([W_OFF + HERO_X, 3.8, HERO_Z + 0.4], { colors: ['#fff6d2', '#b8d8ff'], count: 12, speed: 2.6 });
      }
    },
  });

  // 3D Near-Camera Stage Apron Warm Golden Star Lanterns (`z = +7.4..+7.8`) & Outer-Flank Bokeh Snowflakes!
  const apronStars = [[-6.4, 7.4, 0.44], [-4.1, 7.8, 0.34], [4.1, 7.8, 0.34], [6.4, 7.4, 0.44]].map(([fx, fz, sr], idx) => {
    const flCard = makeCard(makeStarPts(sr, sr * 0.45), {
      paper: H.paper, seed: 940 + idx, thickness: 0.04, edgeWidth: 0.03, edgeColor: '#f7f0e0', back: 'mirror', folds: [],
      glowColor: '#ffe48a', glow: 0.72,
      paint: (P) => { P.gradient('#ffe985', '#d49422', 0.35); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, sr * 0.85, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(flCard); flCard.position.y = 0.48;
    const flWrap = new THREE.Group(); flWrap.add(flCard);
    addWi(H.popup(null, null, { node: flWrap, height: 0.9, x: fx, z: fz, yaw: (idx - 1.5) * 0.08, sway: 0.12, level: true }));
    return { mesh: flCard, ph: idx * 1.4 };
  });
  const fgFlakes = Array.from({ length: 6 }, (_, i) => {
    const sf = makeCard(makeStarPts(0.24 + (i % 2) * 0.05, 0.11), {
      paper: H.paper, seed: 960 + i, thickness: 0.02, edgeWidth: 0.02, edgeColor: '#f7f0e0', back: 'mirror', folds: [],
      glowColor: '#ffe48a', glow: 0.55,
      paint: (P) => { P.gradient('#ffe985', '#d49422', 0.38); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, 0.22, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(sf); group.add(sf);
    const sideX = i < 3 ? (-7.4 + i * 0.9) : (5.6 + (i - 3) * 0.9);
    return { mesh: sf, x0: sideX, z0: 8.2 + (i % 2) * 0.9, ph: i * 1.35, spd: 0.42 + (i % 3) * 0.10 };
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.6, seed: 404, wind: [0.25, -0.10], box: { w: 7.2, d: 6.5, h: 2.3 } });
  life.motes({ count: 46, cut: 'disc', colors: ['#fff4be', '#ffd978', '#ffe99e'], size: [0.022, 0.042], speed: [0.09, 0.20], height: [0.15, 2.4], rise: 0.10, glow: 1.35, near: 5.0 });

  const update = (t, dt) => {
    springAnim.step(dt);
    wiPivot.scale.set(1, 1 + Math.sin(t * 2.0) * 0.006, 1);

    // Wind-up Music Box Auto-Melody Runner
    if (windUpSec > 0) {
      windUpSec = Math.max(0, windUpSec - dt);
      melodyTimer -= dt;
      if (melodyTimer <= 0) {
        melodyTimer = 0.38;
        const noteStar = floatStars[AUTO_MELODY[melodyIdx % AUTO_MELODY.length]];
        melodyIdx++; autoNotesPlayed++;
        noteStar.playStar(false);
        starFlash = Math.max(starFlash, 0.35);
      }
    }
    const gearBoost = windUpSec > 0 ? 4.8 : 1.0;
    for (const gs of gearSpins) gs.pivot.rotation.z += dt * gs.omega * gearBoost;

    for (const fs of floatStars) {
      fs.flash = Math.max(0, fs.flash - dt * 1.6);
      fs.mesh.position.y = fs.baseY + Math.sin(t * 1.6 + fs.ph) * 0.14;
      fs.mesh.rotation.z = Math.sin(t * 0.9 + fs.ph) * 0.09;
      fs.mesh.userData.setGlow?.(0.42 + fs.flash * 2.4);
    }
    for (const ap of apronStars) ap.mesh.position.y = 0.48 + Math.sin(t * 1.8 + ap.ph) * 0.06;
    for (const fl of fgFlakes) {
      const cyc = ((t * fl.spd + fl.ph) % 5.5) / 5.5;
      fl.mesh.position.set(fl.x0 + Math.sin(t * 1.2 + fl.ph) * 0.45, 5.4 - cyc * 4.9, fl.z0);
      fl.mesh.rotation.z = t * 0.8 + fl.ph;
    }
    starFlash = Math.max(0, starFlash - dt * 1.3);
    const sLight = H.lampLights?.[starLampIdx], lLight = H.lampLights?.[treeLampLow];
    if (starIgnited) {
      treetopStar.setState(2.5 + starFlash * 1.8 + 0.25 * Math.sin(t * 3.2), Math.min(0.85, 0.56 + starFlash * 0.3), 2.3 + starFlash * 0.7);
      treeNode.userData.setGlow?.(0.68 + starFlash * 0.35);
      if (sLight) sLight.intensity = 4.8 + starFlash * 3.2 + 0.4 * Math.sin(t * 3.2);
      if (lLight) lLight.intensity = 0.65;
    } else {
      treetopStar.setState(0.45 + 0.18 * Math.sin(t * 3.5), 0.28 + 0.08 * Math.sin(t * 3.5), 1.9);
      treeNode.userData.setGlow?.(0.14 + starFlash * 0.25);
      if (sLight) sLight.intensity = 0.35;
      if (lLight) lLight.intensity = 0.20;
    }
  };

  const reset = () => {
    starIgnited = false; starFlash = 0; windUpSec = 0; constPoints.length = 0; constGeo.setDrawRange(0, 0); setPose('arrive');
  };
  return {
    group, life, popups, interactables, igniteChristmasStar, setPose, update, reset,
    getTreeStarWorldPos: () => [W_OFF + TREE_X, STAR_LOCAL_Y, TREE_Z + 0.25],
    isStarIgnited: () => starIgnited,
    getConstellationCount: () => constPoints.length,
    getAutoNotesPlayed: () => autoNotesPlayed,
    getPoseName: () => wiOrder[wiPoseIdx],
  };
}
