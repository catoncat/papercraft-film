// papercraft_film / seasons / act2_summer.js
// Act 2 · Summer | Asymmetric Seaside Diorama, Breaching Whale, 3D Bokeh Coral Foreground & Z-Axis Origami Seagulls (8.60s)
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, imageCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FILM_CONFIG } from './film_config.js';

export const ACT2_DURATION = 8.60;
const BENCH_X = 0.45, BENCH_Z = 0.85, BENCH_H = 4.65;
const WHALE_T0 = 2.05, WHALE_T1 = 6.15; // Breaches majestically in the left bay right after the paper plane enters!

const C = {
  sand: '#f5ebd2', sandA: '#fbf4df', sandB: '#ede0be', sandC: '#e6d6ae',
  seaDeep: '#235f91', seaMid: '#2f8eb0', seaShallow: '#4fc2ba', foam: '#fffaf0',
  hillA: '#78c2bf', hillB: '#5ea9ad', hillC: '#9ad6cf',
  bushBase: '#5a7c3e', bushDark: '#415d2c', bushTip: '#f2d864', cream: '#faf2da',
};

export const ACT2_SUMMER_BEATS = [
  { id: 'B1', actLabel: '第二幕 · 夏', t0: 0.00, t1: 2.15, pose: 'idle',   title: '纸飞机掠海横穿 · 巨鲸初现海面', sisAction: '怀抱粉螺望海', broAction: '抬头追望纸飞机' },
  { id: 'B2', actLabel: '第二幕 · 夏', t0: 2.15, t1: 4.30, pose: 'listen', title: '蓝鲸破浪跃海 · 姐举海螺听潮', sisAction: '贴耳轻听潮声', broAction: '侧耳静看跃鲸' },
  { id: 'B3', actLabel: '第二幕 · 夏', t0: 4.30, t1: 6.45, pose: 'share',  title: '姐递海螺入耳 · 共听盛夏海浪', sisAction: '递海螺享潮音', broAction: '倾身细听海浪' },
  { id: 'B4', actLabel: '第二幕 · 夏', t0: 6.45, t1: 8.60, pose: 'laugh',  title: '弟推起墨镜展笑 · 相视会心', sisAction: '抱螺温柔相望', broAction: '推镜露眼欢笑' },
];

// Gentle continuous left-to-right drift so C2 seam glides attach with zero velocity discontinuity!
const CAM_KEYS = [
  { t: 0.00, tgt: [-0.95, 3.60, 0.85], dist: 28.8, pitchDeg: 11.4, azim: -0.014, focusBand: 0.58, maxBlur: 7.6, fov: 26 },
  { t: 1.15, tgt: [-0.25, 3.56, 0.85], dist: 27.6, pitchDeg: 11.1, azim: -0.006, focusBand: 0.60, maxBlur: 7.4 },
  { t: 3.10, tgt: [-0.05, 3.46, 0.85], dist: 25.8, pitchDeg: 10.8, azim:  0.010, focusBand: 0.63, maxBlur: 7.1 },
  { t: 5.50, tgt: [ 0.35, 3.38, 0.85], dist: 24.4, pitchDeg: 10.5, azim:  0.012, focusBand: 0.65, maxBlur: 7.0 },
  { t: 7.70, tgt: [ 1.45, 3.46, 0.85], dist: 26.8, pitchDeg: 11.0, azim: -0.004, focusBand: 0.64, maxBlur: 7.3 },
  { t: 8.60, tgt: [ 2.65, 3.52, 0.85], dist: 28.0, pitchDeg: 11.3, azim: -0.010, focusBand: 0.62, maxBlur: 7.5, fov: 26 },
];

const getBeatAt = (rawT) => {
  const t = Math.max(0, Math.min(ACT2_DURATION, rawT));
  return ACT2_SUMMER_BEATS.find((b) => t >= b.t0 && t < b.t1) || ACT2_SUMMER_BEATS[ACT2_SUMMER_BEATS.length - 1];
};
const shoreZ = (x) => -2.1 + Math.sin(x * 0.11 + 0.4) * 0.48 + Math.cos(x * 0.23) * 0.24;

function paintSeasideGround(H, core, rnd) {
  return core.createSeasonGround(H, {
    baseColor: C.sand, seed: 2042, deckleLeft: true, deckleColor: '#fcf6e6', liftY: 0.008,
  }, ({ g, bounds, ppu, X, Z, washes, torn, line, drifts }) => {
    const gx0 = bounds.x0 - 2, gx1 = bounds.x1 + 2, gz0 = bounds.z0 - 2;
    washes([C.sandA, C.sandB, C.sandC, C.sandA]);

    const skyGr = g.createLinearGradient(0, Z(gz0), 0, Z(-38.0));
    skyGr.addColorStop(0.0, '#d6ecf1'); skyGr.addColorStop(0.55, '#e7f2eb'); skyGr.addColorStop(1.0, '#f4f0dc');
    g.fillStyle = skyGr;
    g.fillRect(X(gx0), Z(gz0), (gx1 - gx0) * ppu, (-38.0 - gz0) * ppu);

    const bandPoly = (zTopFn, zBotFn) => {
      const top = [], bot = [];
      for (let x = gx0; x <= gx1; x += 2.2) { top.push([x, zTopFn(x)]); bot.push([x, zBotFn(x)]); }
      top.push([gx1, zTopFn(gx1)]); bot.push([gx1, zBotFn(gx1)]);
      return [...top, ...bot.reverse()];
    };
    torn(bandPoly(() => -38.5, (x) => -23.2 + Math.sin(x * 0.08) * 0.75), C.seaDeep, 'rgba(30,82,126,0.35)');
    for (let i = 0; i < 12; i++) {
      const bx = gx0 + 4 + i * 6.0 + (rnd() - 0.5) * 3, bz = -31 + (rnd() - 0.5) * 9, br = (5.0 + rnd() * 4.0) * ppu;
      const gr = g.createRadialGradient(X(bx), Z(bz), 0, X(bx), Z(bz), br);
      gr.addColorStop(0, P2.rgba(i % 2 ? '#1c4d78' : '#2c72a3', 0.42)); gr.addColorStop(1, P2.rgba(C.seaDeep, 0));
      g.fillStyle = gr; g.fillRect(X(bx) - br, Z(bz) - br, br * 2, br * 2);
    }
    torn(bandPoly((x) => -24.0 + Math.sin(x * 0.08) * 0.7, (x) => -11.2 + Math.sin(x * 0.12 + 0.8) * 0.65), C.seaMid, 'rgba(235,248,252,0.45)');
    torn(bandPoly((x) => -12.0 + Math.sin(x * 0.12 + 0.8) * 0.6, shoreZ), C.seaShallow, 'rgba(255,250,238,0.88)');

    const paintTaperedCrest = (cx, len, zBase, amp, ph, maxW, col) => {
      const steps = 16, top = [], bot = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, x = cx + (u - 0.5) * len;
        const zc = zBase + Math.sin(x * 0.22 + ph) * amp + Math.cos(x * 0.43 - ph) * amp * 0.35;
        const w = maxW * Math.pow(Math.sin(u * Math.PI), 0.78) * (0.82 + 0.36 * Math.sin(u * 9.0 + ph));
        top.push([x, zc - w * 0.5]); bot.push([x, zc + w * 0.5]);
      }
      g.fillStyle = col; g.beginPath();
      top.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
      for (let i = bot.length - 1; i >= 0; i--) g.lineTo(X(bot[i][0]), Z(bot[i][1]));
      g.closePath(); g.fill();
    };
    for (let i = 0; i < 28; i++) {
      const wz = -3.1 - Math.pow(rnd(), 1.35) * 29.0, cx = (rnd() - 0.5) * 56, len = 4.2 + rnd() * 8.5;
      const maxW = 0.14 + rnd() * 0.18, al = Math.max(0.45, 0.88 - (-wz) * 0.012);
      paintTaperedCrest(cx, len, wz, 0.22 + rnd() * 0.18, rnd() * 6.28, maxW, `rgba(255,252,242,${al.toFixed(2)})`);
    }
    for (let i = 0; i < 15; i++) {
      const cx = -28 + i * 4.0 + (rnd() - 0.5) * 1.4;
      paintTaperedCrest(cx, 3.6 + rnd() * 3.8, shoreZ(cx) - 0.25, 0.18, i * 1.1, 0.26, 'rgba(255,251,242,0.88)');
    }
    const wetPts = [], foamPts = [];
    for (let x = gx0; x <= gx1; x += 1.8) { wetPts.push([x, shoreZ(x) + 0.52]); foamPts.push([x, shoreZ(x) + 0.05]); }
    line(wetPts, 0.92, P2.rgba('#e9dcb9', 0.74));
    line(foamPts, 0.30, 'rgba(255,250,240,0.82)');

    drifts((px, py) => {
      if (bounds.z0 + py / ppu < -1.4) return;
      g.fillStyle = rnd() < 0.72 ? (rnd() < 0.5 ? '#d9c59c' : '#cbb489') : (rnd() < 0.6 ? '#f0b8a8' : C.foam);
      g.beginPath(); g.arc(px, py, rnd() < 0.72 ? 1.8 : 2.3, 0, Math.PI * 2); g.fill();
    });
  });
}

export async function buildAct2(H, core, offsetX = 52) {
  const V = '?v=49';
  const [imgIdle, imgListen, imgShare, imgLaugh, imgJelly, imgCoral, imgConch, imgMoon, imgFish, imgStarfish, imgWhale] = await Promise.all([
    core.loadImage(`./assets/poses/summer_bench_1_idle.png${V}`),
    core.loadImage(`./assets/poses/summer_bench_2_listen.png${V}`),
    core.loadImage(`./assets/poses/summer_bench_3_share.png${V}`),
    core.loadImage(`./assets/poses/summer_bench_4_laugh.png${V}`),
    core.loadImage(`./assets/props/summer_jellyfish_tree.png${V}`),
    core.loadImage(`./assets/props/summer_coral.png${V}`),
    core.loadImage(`./assets/props/summer_conch.png${V}`),
    core.loadImage(`./assets/props/summer_crescent_moon.png${V}`),
    core.loadImage(`./assets/props/summer_flying_fish.png${V}`),
    core.loadImage(`./assets/props/summer_starfish.png${V}`),
    core.loadImage(`./assets/props/summer_whale.png${V}`),
  ]);

  const group = new H.THREE.Group(); group.name = 'act2_summer'; group.position.x = offsetX; H.scene.add(group);
  const popups = [];
  const addPop = (h, noSquash = false) => { if (noSquash) h.noFoldSquash = true; group.add(h.group); popups.push(h); return h; };
  const rnd = P2.rng(2042);

  group.add(paintSeasideGround(H, core, rnd));

  const paintHill = (col) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.12), 0.30); P.felt(0.36);
    P.layer((g) => { g.fillStyle = P2.mix(col, '#f7f1d8', 0.36); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f7f1d8', 0.36), { lip: 0.7, shadow: 0.6 });
    P.innerShade(P2.shade(col, -0.40), { alpha: 0.24, blurPx: 7 });
  };
  for (const [hx, hz, hw, hh, hc] of [[-24, -27.5, 22, 3.8, C.hillB], [-9, -28.5, 21, 2.7, C.hillA], [7, -28, 20, 2.2, C.hillC], [22, -27.0, 22, 3.2, C.hillA]]) {
    const layers = [0, 1].map((k) => ({ pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + k }), rnd), paint: paintHill(P2.shade(hc, -0.06 + k * 0.10)), z: k * 0.55 }));
    addPop(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz, level: true }));
  }

  const propOpts = (height, extra = {}) => ({ height, paper: H.paper, rim: 0, back: 'kraft', contact: 0.14, tooth: 0.34, maxPx: 1280, ...extra });

  const moonCard = imageCard(imgMoon, propOpts(6.0, { contact: 0.04 }));
  moonCard.position.y = -0.55;
  const moonPivot = new H.THREE.Group(); moonPivot.add(moonCard);
  addPop(H.popup(null, null, { node: moonPivot, height: 6.0, x: 9.2, z: -30.5, yaw: -0.06, level: true, sway: 0.03 }));

  // Majestic Breaching Blue Watercolor Whale (`imgWhale`) in the open left bay (`z = -15.6`)!
  const WHALE_H = 5.65, WHALE_Z = -15.6;
  const whaleCard = imageCard(imgWhale, { height: WHALE_H, paper: H.paper, thickness: 0.08, rim: 0, contact: 0, tooth: 0.34, back: 'mirror', maxPx: 1280 });
  whaleCard.position.y = -WHALE_H * 0.50;
  const whaleGroup = new H.THREE.Group(); whaleGroup.add(whaleCard); group.add(whaleGroup);

  const foamRingPts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: 0, rx: 2.9, ry: 0.95, lobes: 10, depth: 0.18, n: 64 }), rnd);
  const foamRing = makeCard(foamRingPts, {
    paper: H.paper, thickness: 0.025, edgeWidth: 0.03, seed: 744, back: 'mirror', folds: [],
    paint: (P) => { P.gradient('#ffffff', '#d8f6f8', 0.3); P.felt(0.25); },
  });
  foamRing.rotation.x = -Math.PI / 2; group.add(foamRing);

  const splashDrops = Array.from({ length: 14 }, (_, i) => {
    const dm = makeCard([[0, -0.18], [0.13, -0.04], [0, 0.24], [-0.13, -0.04]], {
      paper: H.paper, thickness: 0.02, edgeWidth: 0.02, seed: 760 + i, back: 'mirror', folds: [],
      paint: (P) => { P.fill(i % 3 === 0 ? '#bceef2' : '#fffdf8'); P.felt(0.2); },
    });
    group.add(dm);
    const ang = -1.15 + (i / 13) * 2.30;
    return { mesh: dm, vx: Math.sin(ang) * (2.2 + (i % 3) * 0.75), vy: 2.8 + Math.cos(ang) * 1.65, vz: ((i % 2) - 0.5) * 0.9 };
  });

  // Grounded Jellyfish trees, corals & conchs (sunk `-0.22m` + sea-foam/sand contact ring so none hover!)
  const makeSeaFoamBase = (rx, ry, seed) => {
    const m = makeCard(P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: 0, rx, ry, lobes: 8, depth: 0.16, n: 48 }), rnd), {
      paper: H.paper, thickness: 0.02, edgeWidth: 0.02, seed, back: 'mirror', folds: [],
      paint: (P) => { P.gradient('#fffef8', '#d4f3f5', 0.35); P.felt(0.22); },
    });
    m.rotation.x = -Math.PI / 2; m.position.y = 0.015;
    return m;
  };
  for (const [idx, [jx, jz, jh, sw, flipX, yaw]] of [[-12.6, -7.8, 6.6, 0.24, false, 0.12], [10.4, -6.8, 6.2, 0.22, true, -0.14], [15.4, -13.6, 5.3, 0.18, false, -0.10]].entries()) {
    const wrap = new H.THREE.Group();
    const jellyCard = imageCard(imgJelly, propOpts(jh, { back: 'mirror', cross: false, flipX }));
    jellyCard.position.y = -0.24;
    wrap.add(makeSeaFoamBase(1.45, 0.62, 620 + idx), jellyCard);
    addPop(H.popup(null, null, { node: wrap, height: jh, x: jx, z: jz, yaw, sway: sw }));
  }
  for (const [idx, [cx, cz, ch, sw, flipX, yaw]] of [[-9.8, -4.2, 4.1, 0.12, false, 0.14], [11.0, -9.2, 3.8, 0.10, true, -0.12], [-14.6, -11.4, 3.5, 0.10, true, 0.10]].entries()) {
    const wrap = new H.THREE.Group();
    const coralCard = imageCard(imgCoral, propOpts(ch, { flipX }));
    coralCard.position.y = -0.20;
    wrap.add(makeSeaFoamBase(1.15, 0.52, 640 + idx), coralCard);
    addPop(H.popup(null, null, { node: wrap, height: ch, x: cx, z: cz, yaw, sway: sw }));
  }
  for (const [sx, sz, sh, flipX, yaw] of [[-7.0, -0.4, 2.50, false, 0.18], [8.2, -1.6, 2.80, true, -0.16]]) {
    const wrap = new H.THREE.Group();
    const shMesh = core.makeGroundShadowMesh(H.THREE, 2.1, 0.85, 0.80); shMesh.position.y = 0.015;
    const conchCard = imageCard(imgConch, propOpts(sh, { flipX }));
    conchCard.position.y = -0.14; wrap.add(shMesh, conchCard);
    addPop(H.popup(null, null, { node: wrap, height: sh, x: sx, z: sz, yaw, sway: 0.08 }));
  }

  for (const [bx, bz, sc] of [[-7.4, 4.8, 0.56], [8.4, 4.2, 0.64], [-11.4, 1.4, 0.76], [12.0, 0.8, 0.74]]) {
    clusterLayout(bx, bz, { n: 2, size: 2.5, seed: Math.abs(Math.round(bx * 19 + bz * 31)) + 3 }).forEach((c, idx) => {
      const pts = P2.roughen(P2.shape.mound(rnd, { w: 2.9 * c.scale * sc, h: 2.0 * c.scale * sc, lobes: 7, depth: 0.2 }), rnd);
      addPop(H.popup(pts, (P) => {
        const { box } = P; P.gradient(C.bushBase, C.bushDark, 0.25); P.felt(0.42);
        for (const [lx, ly, lr, col] of [[-0.24, 0.68, 0.18, idx % 2 ? C.bushTip : C.cream], [0.04, 0.76, 0.20, C.bushTip], [0.26, 0.64, 0.17, C.cream]]) {
          P.layer((g) => {
            g.fillStyle = col;
            for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.ellipse(lx * box.w + Math.cos(a) * lr * box.w * 0.36, ly * box.h + Math.sin(a) * lr * box.w * 0.32, lr * box.w * 0.44, lr * box.w * 0.34, a, 0, Math.PI * 2); g.fill(); }
          }, col, { shadow: 0.9, lip: 0.9 });
        }
      }, { x: c.x, z: c.z, yaw: c.yaw * 0.15, sway: 0.45 }));
    });
  }

  // NEW 3D NEAR-CAMERA BOKEH FOREGROUND (`z = +7.6 .. +7.8` inside 26° frustum corners)!
  for (const [fgX, fgZ, fgH, img, flip] of [[-6.9, 7.6, 2.35, imgCoral, false], [6.8, 7.8, 1.95, imgConch, true]]) {
    const fgWrap = new H.THREE.Group();
    const fgCard = imageCard(img, propOpts(fgH, { flipX: flip, contact: 0, maxPx: 640 }));
    fgCard.position.y = -0.28; fgWrap.add(fgCard);
    addPop(H.popup(null, null, { node: fgWrap, height: fgH, x: fgX, z: fgZ, yaw: flip ? -0.14 : 0.14, sway: 0.22, level: true }), true);
  }

  const starCard = imageCard(imgStarfish, propOpts(1.05, { contact: 0.08 }));
  const starPivot = new H.THREE.Group(); starPivot.add(starCard);
  starPivot.userData.follow = (p) => { starCard.rotation.x = -0.86 * p; };
  addPop(H.popup(null, null, { node: starPivot, height: 1.05, x: -4.45, z: 3.15, yaw: 0.14, level: true, sway: 0 }));

  const benchRoot = new H.THREE.Group(), benchCardPivot = new H.THREE.Group();
  const benchShadow = core.makeGroundShadowMesh(H.THREE, 6.3, 1.45, 0.90);
  benchShadow.position.set(0, 0.022, 0.05);
  benchRoot.add(benchShadow, benchCardPivot);

  const benchMeshes = {};
  for (const [k, img] of Object.entries({ idle: imgIdle, listen: imgListen, share: imgShare, laugh: imgLaugh })) {
    const m = imageCard(img, { height: BENCH_H, paper: H.paper, thickness: 0.085, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', maxPx: 1280 });
    m.visible = k === 'idle'; benchCardPivot.add(m); benchMeshes[k] = m;
  }
  addPop(H.popup(null, null, { node: benchRoot, height: BENCH_H, x: BENCH_X, z: BENCH_Z, yaw: 0, level: true, sway: 0 }), true);

  const flyingFish = [];
  for (const [fx, fz, fh, dir, ph, per] of [[-8.2, -6.4, 0.80, 1, 0.2, 3.8], [7.4, -6.8, 0.80, -1, 0.8, 3.9], [6.4, -10.6, 0.72, -1, 2.2, 4.2]]) {
    const fm = imageCard(imgFish, { height: fh, paper: H.paper, thickness: 0.03, rim: 0, back: 'mirror', flipX: dir < 0, contact: 0, tooth: 0.28, maxPx: 1280 });
    const fg = new H.THREE.Group(); fg.add(fm); group.add(fg);
    flyingFish.push({ group: fg, x0: fx, z0: fz, dir, ph, per });
  }

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4.2, seed: 208, wind: [0.85, 0.18] });
  life.motes({ count: 36, colors: ['#fffbe6', '#c8f5f0', '#ffe99c'], size: [0.032, 0.056], speed: [0.16, 0.34], height: [0.35, 3.2], rise: 0.10, glow: 1.05 });

  let curPose = 'idle', curBeat = ACT2_SUMMER_BEATS[0], whaleY = -4.0;

  const evalCamera = (localT) => {
    const t = Math.max(0, Math.min(ACT2_DURATION, localT));
    const k = core.interpKeyframes(CAM_KEYS, t);
    const wTgt = [k.tgt[0] + offsetX, k.tgt[1], k.tgt[2]];
    return {
      ...k, fov: k.fov ?? 26, tgt: wTgt, target: wTgt, yaw: k.azim, focusZ: BENCH_Z,
      pos: polarCameraPos({ target: wTgt, azim: k.azim, pitchDeg: k.pitchDeg, dist: k.dist, time: t, drift: 0.10 }),
    };
  };

  const update = (localT, dt) => {
    const t = Math.max(0, Math.min(ACT2_DURATION, localT));
    life.update(dt, H.target);
    curBeat = getBeatAt(t);
    if (curBeat.pose !== curPose) {
      curPose = curBeat.pose;
      for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === curPose;
    }
    benchCardPivot.scale.set(1, 1 + Math.sin(t * 2.15) * 0.0055, 1);
    benchCardPivot.rotation.set(0, 0, Math.sin(t * 1.70) * 0.0065);

    if (t >= WHALE_T0 && t <= WHALE_T1) {
      const u = (t - WHALE_T0) / (WHALE_T1 - WHALE_T0);
      const wx = -8.6 + 4.4 * u;
      whaleY = -3.2 + 5.05 * Math.sin(u * Math.PI);
      whaleGroup.visible = true;
      whaleGroup.position.set(wx, whaleY, WHALE_Z);
      whaleGroup.rotation.set(0, 0.08, 0.30 - 0.88 * u);

      const foamAmp = Math.max(Math.exp(-(((u - 0.16) / 0.13) ** 2)), Math.exp(-(((u - 0.84) / 0.14) ** 2)));
      foamRing.visible = foamAmp > 0.05;
      foamRing.position.set(u < 0.5 ? -7.6 : -4.8, 0.045, WHALE_Z + 0.55);
      foamRing.scale.setScalar(0.55 + (1 - foamAmp) * 0.65);

      const burstOriginX = u < 0.52 ? -7.5 : -4.9;
      const burstDt = u < 0.52 ? (t - (WHALE_T0 + 0.42)) : (t - (WHALE_T0 + 3.25));
      for (const sp of splashDrops) {
        if (burstDt > 0 && burstDt < 1.25) {
          sp.mesh.visible = true;
          sp.mesh.position.set(burstOriginX + sp.vx * burstDt, 0.15 + sp.vy * burstDt - 3.6 * burstDt * burstDt, WHALE_Z + 0.7 + sp.vz * burstDt);
          sp.mesh.rotation.z = -Math.atan2(sp.vx, sp.vy - 7.2 * burstDt);
          sp.mesh.scale.setScalar(Math.max(0.05, 1 - burstDt / 1.25));
        } else {
          sp.mesh.visible = false;
        }
      }
    } else {
      whaleY = -4.0; whaleGroup.visible = false; foamRing.visible = false;
      for (const sp of splashDrops) sp.mesh.visible = false;
    }

    for (const f of flyingFish) {
      const u = ((t + f.ph) % f.per) / f.per, vx = f.dir * 3.1, vy = (4 - 8 * u) * 2.55;
      f.group.visible = u > 0.06 && u < 0.94;
      f.group.position.set(f.x0 + f.dir * (u - 0.5) * 3.1, 0.45 + 4 * u * (1 - u) * 2.55, f.z0 + (u - 0.5) * 2.0);
      f.group.rotation.set(0.06 * Math.sin(u * Math.PI), f.dir * 0.16, f.dir * Math.atan2(vy, Math.abs(vx)) * 0.48);
    }
  };

  const reset = () => {
    life.reset(H.target); curPose = 'idle'; curBeat = ACT2_SUMMER_BEATS[0];
    for (const [k, m] of Object.entries(benchMeshes)) m.visible = k === 'idle';
    benchCardPivot.scale.set(1, 1, 1); benchCardPivot.rotation.set(0, 0, 0);
    update(0, 0);
  };

  return {
    id: 'summer', offsetX, group, life, popups, mood: core.SEASON_MOODS.summer,
    bgColor: '#dff3fa', beyondColor: '#cce8ee', camKeys: CAM_KEYS,
    poemEntry: {
      line1: FILM_CONFIG.poems.summer.line1,
      line2: FILM_CONFIG.poems.summer.line2,
      skyTop: '8.8%',
      skyLeft: '50%',
      skyColor: '#2d1c0d', skyColor2: '#452c16',
      skyShadow: '0 1px 10px rgba(242,251,255,0.94), 0 1px 2px rgba(255,253,246,0.98)',
      skyWindow: [0.65, 2.85, 7.35, 8.00], // `8.35..10.55s`: brushed open cleanly right as C2 glide settles!
    },
    beats: ACT2_SUMMER_BEATS, evalCamera, update, reset,
    getTelemetry: () => ({
      act: 'summer', slowWalkSec: 0, baseJitterPx: 0, pose: curPose,
      benchPos: [BENCH_X, 0, BENCH_Z], whaleY: +whaleY.toFixed(2),
      sister: { action: curBeat.sisAction, pose: curPose },
      brother: { action: curBeat.broAction, pose: curPose },
    }),
  };
}
