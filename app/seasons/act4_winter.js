// papercraft_film / seasons / act4_winter.js
// Act 4 · Winter | Starry Christmas Theater, Star Ignition, Bokeh Footlight Stars, Z-Axis Star-Birds & Dedication (11.70s)
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FILM_CONFIG } from './film_config.js';

export const ACT4_DURATION = 11.70;
const STAR_IGNITE_T = 5.10;
const HERO_X = 1.85, HERO_Z = 0.95, HERO_H = 5.15;
const TREE_X = -3.45, TREE_Z = -0.35, TREE_H = 6.95;
const STAR_Y_FRAC = 0.9132;
const STAR_LOCAL_Y = +(TREE_H * STAR_Y_FRAC).toFixed(3);
const STAR_POS = [TREE_X, STAR_LOCAL_Y, TREE_Z + 0.25];

const C = {
  bg: '#121d46', nightMid: '#18275a', nightDark: '#0b1230', nightGlow: '#203272',
  gold: '#f4c852', goldBright: '#ffe985', goldDeep: '#d49422',
  hillFar: '#232056', hillNear: '#312e6e', hillRim: '#e5d2a4',
  edge: '#f7f0e0', ink: '#3d2817',
};

export const ACT4_WINTER_BEATS = [
  { id: 'b1', actLabel: '第四幕 · 冬', t0: 0.00, t1: 2.75, pose: 'arrive',     label: '幕启·纸飞机拂星写诗', title: '幕启·纸飞机拂星写诗' },
  { id: 'b2', actLabel: '第四幕 · 冬', t0: 2.75, t1: 5.10, pose: 'light_tree', label: '引愿·回旋点亮树顶星', title: '引愿·回旋点亮树顶星' },
  { id: 'b3', actLabel: '第四幕 · 冬', t0: 5.10, t1: 7.75, pose: 'wonder',     label: '亮星·满树暖光共仰望', title: '亮星·满树暖光共仰望' },
  { id: 'b4', actLabel: '第四幕 · 冬', t0: 7.75, t1: 11.70, pose: 'finale',    label: `落版·致${FILM_CONFIG.cast.sister}与${FILM_CONFIG.cast.brother}`, title: `落版·致${FILM_CONFIG.cast.sister}与${FILM_CONFIG.cast.brother}` },
];

const CAM_KEYS = [
  { t: 0.00,  tgt: [-0.95, 3.28, 0.45], dist: 28.6, pitchDeg: 13.6, azim: -0.014, focusBand: 0.62, maxBlur: 7.8, fov: 26 },
  { t: 1.05,  tgt: [-0.35, 3.26, 0.45], dist: 27.2, pitchDeg: 13.3, azim: -0.004, focusBand: 0.63, maxBlur: 7.5, fov: 26 },
  { t: 2.80,  tgt: [-0.30, 3.28, 0.45], dist: 25.8, pitchDeg: 13.0, azim:  0.008, focusBand: 0.64, maxBlur: 7.4, fov: 26 },
  { t: 5.10,  tgt: [-0.42, 3.38, 0.35], dist: 25.2, pitchDeg: 12.8, azim:  0.014, focusBand: 0.65, maxBlur: 7.2, fov: 26 },
  { t: 7.75,  tgt: [ 0.05, 3.25, 0.55], dist: 24.6, pitchDeg: 12.9, azim:  0.006, focusBand: 0.66, maxBlur: 7.0, fov: 26 },
  { t: 11.70, tgt: [-0.12, 3.35, 0.35], dist: 27.8, pitchDeg: 13.6, azim:  0.000, focusBand: 0.68, maxBlur: 7.2, fov: 26 },
];

const sm = (u) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };

function makeStarPts(rOut, rIn = rOut * 0.44, spikes = 5) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / spikes, r = i % 2 === 0 ? rOut : rIn;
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
  gr.addColorStop(0, 'rgba(255,246,190,0.95)'); gr.addColorStop(0.38, 'rgba(255,212,92,0.52)');
  gr.addColorStop(0.75, 'rgba(255,186,60,0.12)'); gr.addColorStop(1, 'rgba(255,180,50,0)');
  hg.fillStyle = gr; hg.fillRect(0, 0, 128, 128);
  const haloMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.0 });
  const halo = new THREE.Sprite(haloMat); halo.scale.set(1.8, 1.8, 1); halo.position.z = -0.02;
  const starCard = makeCard(makeStarPts(0.58, 0.26), {
    paper: H.paper, seed: 432, thickness: 0.06, edgeWidth: 0.05, edgeColor: C.edge, ink: C.ink,
    back: 'mirror', folds: [], glowColor: '#ffe27a', glow: 0.04,
    paint: (P) => { P.gradient(C.goldBright, C.goldDeep, 0.35); P.felt(0.26); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, 0.54, 0, Math.PI * 2); gc.fill(); }); },
  });
  g.add(halo, starCard);
  return {
    group: g,
    setState: (glowV, haloOp, haloSc) => {
      starCard.userData.setGlow?.(glowV);
      haloMat.opacity = haloOp;
      halo.scale.set(haloSc, haloSc, 1);
    },
  };
}

export async function buildAct4(H, core, offsetX = 156) {
  const V = '?v=39';
  const [imgArrive, imgLight, imgWonder, imgFinale, imgTree, imgGear, imgCurtainL, imgCurtainR] = await Promise.all([
    core.loadImage(`./assets/poses/winter_1_arrive.png${V}`),
    core.loadImage(`./assets/poses/winter_2_light_tree.png${V}`),
    core.loadImage(`./assets/poses/winter_3_wonder.png${V}`),
    core.loadImage(`./assets/poses/winter_4_finale.png${V}`),
    core.loadImage(`./assets/props/winter_christmas_tree.png${V}`),
    core.loadImage(`./assets/props/winter_gold_gear.png${V}`),
    core.loadImage(`./assets/props/winter_curtain_left.png${V}`),
    core.loadImage(`./assets/props/winter_curtain_right.png${V}`),
  ]);

  const group = new H.THREE.Group(); group.name = 'act4_winter'; group.position.x = offsetX; H.scene.add(group);
  const popups = [];
  const addPop = (h, noSquash = false) => { if (noSquash) h.noFoldSquash = true; group.add(h.group); popups.push(h); return h; };

  const rnd = P2.rng(404);
  group.add(core.createSeasonGround(H, {
    baseColor: C.bg, seed: 404, deckleLeft: true, deckleColor: '#d8c8a6', liftY: 0.024,
  }, ({ g, W, H: Hpx, ppu, X, Z, drifts }) => {
    for (const [cx, cz, r, col, a] of [[-18, -14, 24, C.nightGlow, 0.35], [16, -12, 26, C.nightMid, 0.42], [0, 8, 22, C.nightDark, 0.28]]) {
      const gr = g.createRadialGradient(X(cx), Z(cz), 0, X(cx), Z(cz), r * ppu);
      gr.addColorStop(0, P2.rgba(col, a)); gr.addColorStop(1, P2.rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, Hpx);
    }
    for (const [px, pz, rx, rz, a] of [[HERO_X, HERO_Z, 4.8, 2.8, 0.56], [TREE_X, TREE_Z, 4.8, 2.9, 0.50], [-0.8, 0.4, 6.8, 3.6, 0.34]]) {
      g.save(); g.translate(X(px), Z(pz)); g.scale(1, rz / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx * ppu);
      gr.addColorStop(0, `rgba(255,224,145,${a})`); gr.addColorStop(0.5, `rgba(232,168,72,${a * 0.42})`); gr.addColorStop(1, 'rgba(232,168,72,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * ppu, 0, Math.PI * 2); g.fill(); g.restore();
    }
    const constellations = [
      [[-8.2, 1.8], [-6.6, 2.9], [-4.8, 2.1], [-3.8, 3.6], [-6.6, 2.9], [-7.4, 4.5]],
      [[-2.2, 2.6], [-0.4, 3.4], [1.2, 2.8], [2.5, 4.1], [0.5, 4.7], [-0.4, 3.4]],
      [[4.9, 1.8], [6.7, 2.9], [8.3, 2.0], [9.1, 3.7], [7.5, 4.5]],
      [[-4.2, 5.2], [-1.8, 6.1], [0.3, 5.4], [2.3, 6.3], [4.4, 5.3]],
    ];
    g.strokeStyle = 'rgba(248,208,96,0.82)'; g.lineWidth = 0.060 * ppu; g.lineCap = 'round';
    for (const cPts of constellations) {
      g.beginPath(); cPts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke();
      for (const [x, z] of cPts) { g.fillStyle = '#fff0b2'; g.beginPath(); g.arc(X(x), Z(z), 0.11 * ppu, 0, Math.PI * 2); g.fill(); }
    }
    drifts((x, y) => {
      g.fillStyle = rnd() < 0.7 ? 'rgba(255,228,145,0.68)' : 'rgba(180,205,255,0.45)';
      g.beginPath(); g.arc(x, y, 1.2 + rnd() * 1.3, 0, Math.PI * 2); g.fill();
    }, { n: 2400, inside: 0.24, outside: 0.05 });
  }));

  const paintHill = (col) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.16), P2.shade(col, -0.2), 0.35); P.felt(0.38);
    P.layer((g) => { g.fillStyle = C.hillRim; g.fillRect(box.x0 - 0.2, box.y1 - 0.14, box.w + 0.4, 0.2); }, C.hillRim, { lip: 0.4, shadow: 0.4 });
    P.innerShade('#090d28', { alpha: 0.38, blurPx: 8 });
  };
  for (const [hx, hz, hw, hh, hc] of [
    [-19, -21.5, 22, 4.7, C.hillFar], [4, -22.2, 25, 4.4, C.hillFar], [22, -21.0, 21, 4.7, C.hillFar],
    [-12, -14.2, 21, 3.7, C.hillNear], [12, -14.6, 22, 3.9, C.hillNear],
  ]) {
    const layers = [0, 1].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.1), h: hh * (1 - k * 0.16), bumps: 3 + k }), rnd),
      paint: paintHill(P2.shade(hc, k * 0.12)), z: k * 0.45,
    }));
    addPop(H.popup(null, null, { node: layeredCard(layers, { ...H.cardOpts(hx, hz, 1, null, 1), edgeColor: C.edge, ink: C.ink }), height: hh, x: hx, z: hz, level: true }));
  }

  const gearSpins = [];
  for (const [gx, gz, hubY, gearH, omega] of [[6.6, -19.8, 2.35, 5.6, -0.10], [-10.8, -21.2, 2.15, 4.8, 0.13]]) {
    const gearCard = imageCard(imgGear, { height: gearH, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: C.edge, tooth: 0.32, contact: 0, rim: 0 });
    gearCard.position.y = -gearH / 2;
    const spinPivot = new H.THREE.Group(); spinPivot.position.set(0, hubY, 0); spinPivot.add(gearCard);
    const gearRoot = new H.THREE.Group(); gearRoot.add(spinPivot);
    addPop(H.popup(null, null, { node: gearRoot, height: hubY + gearH / 2, x: gx, z: gz, yaw: 0, sway: 0, level: true }));
    gearSpins.push({ pivot: spinPivot, omega });
  }

  const curtainL = imageCard(imgCurtainL, { height: 14.0, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#3a1418', tooth: 0.32, contact: 0.10, rim: 0 });
  const curtainR = imageCard(imgCurtainR, { height: 14.0, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: '#3a1418', tooth: 0.32, contact: 0.10, rim: 0 });
  curtainL.position.y = curtainR.position.y = -0.55;
  const wrapL = new H.THREE.Group(); wrapL.add(curtainL);
  const wrapR = new H.THREE.Group(); wrapR.add(curtainR);
  const popCurtainL = addPop(H.popup(null, null, { node: wrapL, height: 13.5, x: -12.4, z: 3.1, yaw: 0.07, sway: 0, level: true }), true);
  const popCurtainR = addPop(H.popup(null, null, { node: wrapR, height: 13.5, x:  12.4, z: 3.1, yaw: -0.07, sway: 0, level: true }), true);

  const treeWrap = new H.THREE.Group();
  const treeSh = core.makeGroundShadowMesh(H.THREE, 4.2, 1.50, 0.85); treeSh.position.y = 0.012;
  const treeNode = imageCard(imgTree, {
    height: TREE_H, cross: false, paper: H.paper, thickness: 0.08, back: 'mirror', edgeColor: C.edge,
    tooth: 0.32, contact: 0.14, rim: 0, glow: makeTreeGlowCanvas(imgTree), glowColor: '#ffe082', glowIntensity: 0.06,
  });
  treeNode.position.y = -0.10;
  H.glowing(treeNode);
  treeWrap.add(treeSh, treeNode);
  const treePop = addPop(H.popup(null, null, { node: treeWrap, height: TREE_H, x: TREE_X, z: TREE_Z, yaw: 0.06, sway: 0.10, level: true }), true);
  const treetopStar = makeTreetopStar(H); treetopStar.group.position.set(0, STAR_LOCAL_Y - 0.10, 0.22);
  treePop.pivot.add(treetopStar.group);

  const treeLowLampIdx = H.lamp(TREE_X + offsetX + 0.30, 2.2, TREE_Z + 1.35, 0.12, 9.5) - 1;
  const treeMidLampIdx = H.lamp(TREE_X + offsetX - 0.15, 4.5, TREE_Z + 1.20, 0.10, 8.5) - 1;
  H.lamp(HERO_X + offsetX - 0.30, 3.1, HERO_Z + 1.95, 0.52, 12.0);
  const starLampIdx = H.lamp(TREE_X + offsetX, STAR_LOCAL_Y, TREE_Z + 0.95, 0, 18) - 1;

  const heroRoot = new H.THREE.Group(), heroCardPivot = new H.THREE.Group();
  const heroSh = core.makeGroundShadowMesh(H.THREE, 4.0, 1.20, 0.85); heroSh.position.y = 0.012;
  heroRoot.add(heroSh, heroCardPivot);
  const poseMeshes = {};
  for (const [key, img] of [['arrive', imgArrive], ['light_tree', imgLight], ['wonder', imgWonder], ['finale', imgFinale]]) {
    const m = imageCard(img, { height: HERO_H, paper: H.paper, thickness: 0.075, back: 'mirror', edgeColor: C.edge, tooth: 0.30, contact: 0.14, rim: 0 });
    m.visible = key === 'arrive'; heroCardPivot.add(m); poseMeshes[key] = m;
  }
  addPop(H.popup(null, null, { node: heroRoot, height: HERO_H, x: HERO_X, z: HERO_Z, yaw: 0, sway: 0, level: true }), true);

  const floatStars = [];
  [[-6.8, 5.2, -1.6, 0.32], [-6.2, 3.9, -0.8, 0.26], [-7.2, 2.9, 1.8, 0.26],
    [6.8, 4.5, 1.2, 0.30], [7.6, 5.4, -1.8, 0.30], [-1.2, 5.2, -1.4, 0.25]].forEach(([sx, sy, sz, sr], idx) => {
    const sCard = makeCard(makeStarPts(sr, sr * 0.45), {
      paper: H.paper, seed: 800 + idx, thickness: 0.04, edgeWidth: 0.035, edgeColor: C.edge, ink: C.ink, back: 'mirror', folds: [], glowColor: '#ffe07a', glow: 0.28,
      paint: (P) => { P.gradient(C.goldBright, C.goldDeep, 0.38); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, sr * 0.45, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(sCard);
    const wrap = new H.THREE.Group(); sCard.position.y = sy; wrap.add(sCard);
    addPop(H.popup(null, null, { node: wrap, height: sy + sr, x: sx, z: sz, yaw: (idx % 3 - 1) * 0.16, sway: 0.14, level: true }));
    floatStars.push({ mesh: sCard, baseY: sy, phase: idx * 1.15 });
  });

  // NEW 3D NEAR-CAMERA BOKEH FOREGROUND: Warm Golden Stage Apron Stars (`z = +7.4`) + Z-Axis Golden Origami Star-Cranes!
  for (const [idx, [fx, fz, sr]] of [[-6.4, 7.4, 0.44], [-4.1, 7.8, 0.34], [4.1, 7.8, 0.34], [6.4, 7.4, 0.44]].entries()) {
    const flCard = makeCard(makeStarPts(sr, sr * 0.45), {
      paper: H.paper, seed: 940 + idx, thickness: 0.04, edgeWidth: 0.03, edgeColor: C.edge, ink: C.ink, back: 'mirror', folds: [],
      glowColor: '#ffe48a', glow: 0.68,
      paint: (P) => { P.gradient(C.goldBright, C.goldDeep, 0.35); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, sr * 0.85, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(flCard);
    flCard.position.y = 0.46;
    const flWrap = new H.THREE.Group(); flWrap.add(flCard);
    addPop(H.popup(null, null, { node: flWrap, height: 0.9, x: fx, z: fz, yaw: (idx - 1.5) * 0.08, sway: 0.12, level: true }), true);
  }

  const fgSnowflakes = Array.from({ length: 6 }, (_, i) => {
    const sf = makeCard(makeStarPts(0.24 + (i % 2) * 0.06, 0.11, 5), {
      paper: H.paper, seed: 960 + i, thickness: 0.02, edgeWidth: 0.02, edgeColor: C.edge, ink: C.ink, back: 'mirror', folds: [],
      glowColor: '#ffe48a', glow: 0.55,
      paint: (P) => { P.gradient(C.goldBright, C.goldDeep, 0.38); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, 0.22, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(sf);
    group.add(sf);
    // Keep strictly on the outer left/right flanks (`|x| >= 5.6`) so they frame the bokeh edges without crossing faces!
    const sideX = i < 3 ? (-7.4 + i * 0.9) : (5.6 + (i - 3) * 0.9);
    return { mesh: sf, x0: sideX, z0: 8.2 + (i % 2) * 0.9, ph: i * 1.35, spd: 0.42 + (i % 3) * 0.10 };
  });

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.6, seed: 404, wind: [0.25, -0.10], box: { w: 7.2, d: 6.5, h: 2.3 } });
  life.motes({ count: 54, cut: 'disc', colors: ['#fff4be', '#ffd978', '#ffe99e'], size: [0.020, 0.040], speed: [0.09, 0.20], height: [0.15, 2.15], rise: 0.10, glow: 1.30, near: 5.0 });
  const starBurst = life.bursts({ capacity: 48, cut: 'flake', colors: ['#fff6c4', '#ffd35c', '#ffbc42'], size: [0.07, 0.13], gravity: 1.65, drag: 1.85, glow: 1.55 });

  let curPose = 'arrive', curBeat = 'b1', gearAngle = 0, starIgnited = false;
  const evalCamera = (localT) => {
    const k = core.interpKeyframes(CAM_KEYS, Math.max(0, Math.min(ACT4_DURATION, localT)));
    const wTgt = [k.tgt[0] + offsetX, k.tgt[1], k.tgt[2]];
    return {
      target: wTgt, tgt: wTgt, azim: k.azim, yaw: k.azim, dist: k.dist, pitchDeg: k.pitchDeg, fov: 26,
      focusBand: k.focusBand, focusZ: HERO_Z, maxBlur: k.maxBlur,
      pos: polarCameraPos({ target: wTgt, azim: k.azim, pitchDeg: k.pitchDeg, dist: k.dist, time: localT, drift: 0.10 }),
    };
  };

  const update = (localT, dt) => {
    life.update(dt, H.target);
    const beatObj = ACT4_WINTER_BEATS.find((b) => localT < b.t1) || ACT4_WINTER_BEATS[ACT4_WINTER_BEATS.length - 1];
    curBeat = beatObj.id;
    if (beatObj.pose !== curPose) {
      curPose = beatObj.pose;
      for (const k of Object.keys(poseMeshes)) poseMeshes[k].visible = k === curPose;
    }
    heroCardPivot.scale.set(1, 1 + Math.sin(localT * 2.0) * 0.0055, 1);
    heroCardPivot.rotation.set(0, 0, Math.sin(localT * 1.55) * 0.006);

    for (const gs of gearSpins) gs.pivot.rotation.z = localT * gs.omega;
    gearAngle = gearSpins[0].pivot.rotation.z;
    for (const fs of floatStars) {
      fs.mesh.position.y = fs.baseY + Math.sin(localT * 1.6 + fs.phase) * 0.14;
      fs.mesh.rotation.z = Math.sin(localT * 0.9 + fs.phase) * 0.09;
    }
    for (const sf of fgSnowflakes) {
      const cyc = ((localT * sf.spd + sf.ph) % 6.0) / 6.0;
      sf.mesh.position.set(sf.x0 + Math.sin(localT * 0.9 + sf.ph) * 0.55, 6.2 - cyc * 5.6, sf.z0 - cyc * 1.8);
      sf.mesh.rotation.set(0.25 * Math.sin(localT + sf.ph), localT * 0.6, localT * 0.45 + sf.ph);
    }

    const curtDraw = sm((localT - 7.90) / 2.80);
    popCurtainL.group.position.x = -12.4 + curtDraw * 1.85;
    popCurtainR.group.position.x =  12.4 - curtDraw * 1.85;

    const starLight = H.lampLights?.[starLampIdx], lowLamp = H.lampLights?.[treeLowLampIdx], midLamp = H.lampLights?.[treeMidLampIdx];
    if (localT < STAR_IGNITE_T) {
      starIgnited = false;
      treetopStar.setState(0.05, 0.0, 1.8); treetopStar.group.scale.setScalar(0.92);
      treeNode.userData.setGlow?.(0.06);
      if (starLight) starLight.intensity = 0;
      if (lowLamp) lowLamp.intensity = 0.12;
      if (midLamp) midLamp.intensity = 0.10;
    } else {
      if (!starIgnited) {
        starIgnited = true;
        starBurst.spawn([STAR_POS[0] + offsetX, STAR_POS[1] - 0.15, STAR_POS[2]], { count: 28, speed: [0.8, 1.7], upBoost: 0.15, scale: 0.85, life: [0.9, 1.5] });
      }
      const flash = Math.exp(-(localT - STAR_IGNITE_T) * 3.8);
      treetopStar.setState(2.6 + flash * 1.4 + 0.25 * Math.sin(localT * 3.2), Math.min(0.78, 0.52 + flash * 0.28), 2.2 + flash * 0.6);
      treetopStar.group.scale.setScalar(1.02 + flash * 0.14 + 0.025 * Math.sin(localT * 3.2));
      treeNode.userData.setGlow?.(0.62 + flash * 0.30);
      if (starLight) starLight.intensity = 4.6 + flash * 3.2 + 0.45 * Math.sin(localT * 3.2);
      if (lowLamp) lowLamp.intensity = 0.62;
      if (midLamp) midLamp.intensity = 0.56;
    }
  };

  const reset = () => {
    life.reset(H.target); curPose = 'arrive'; curBeat = 'b1'; starIgnited = false; gearAngle = 0;
    for (const k of Object.keys(poseMeshes)) poseMeshes[k].visible = k === 'arrive';
    for (const gs of gearSpins) gs.pivot.rotation.z = 0;
    popCurtainL.group.position.x = -12.4; popCurtainR.group.position.x = 12.4;
    treetopStar.setState(0.05, 0.0, 1.8); treetopStar.group.scale.setScalar(0.92);
    treeNode.userData.setGlow?.(0.06);
    if (H.lampLights?.[starLampIdx]) H.lampLights[starLampIdx].intensity = 0;
  };

  return {
    id: 'winter', offsetX, group, life, popups, mood: core.SEASON_MOODS.winter,
    bgColor: '#121d46', beyondColor: '#121d46', camKeys: CAM_KEYS,
    poemEntry: {
      line1: FILM_CONFIG.poems.winter.line1,
      line2: FILM_CONFIG.poems.winter.line2,
      skyTop: '4.6%',
      skyLeft: '51%',
      skyColor: '#ffeab3', skyColor2: '#ffdf94',
      skyShadow: '0 2px 14px rgba(5,9,28,0.95), 0 0 18px rgba(255,224,145,0.38)',
      skyWindow: [0.65, 2.85, 6.95, 7.65], // `26.95..29.15s`: brushed open right as C2 glide settles!
      dedication: {
        title: FILM_CONFIG.dedication.title,
        subtitle: FILM_CONFIG.dedication.subtitle,
        top: '5.4%',
        window: [7.95, 8.75, 11.15, 11.65],
      },
    },
    beats: ACT4_WINTER_BEATS, evalCamera, update, reset,
    getTelemetry: () => ({
      act: 'winter', slowWalkSec: 0, baseJitterPx: 0, pose: curPose,
      sister: { action: curBeat, pose: curPose }, brother: { action: curBeat, pose: curPose },
      gearAngle: +gearAngle.toFixed(3), starIgnited,
    }),
  };
}
