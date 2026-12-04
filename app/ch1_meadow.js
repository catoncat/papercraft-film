// Chapter 1 · 晴空纸飞机 ("折一只纸飞机，穿过晴朗的风 / 盛夏记得，你们并肩奔跑的午后")
// Duration: 6.0s — 0..0.25s flat -> 0.25..1.5s pop-up rise -> 1.4..4.9s dolly-in + soaring paper plane -> 5.15..6.0s fold flat!
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import { glideSchedule, polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { createHarness } from './harness.js';
import { loadImage, buildDualPuppet } from './puppet.js';

const manifest = await (await fetch('./assets/slots/manifest.json')).json();
const [sisHead, sisBody, broHead, broBody] = await Promise.all([
  loadImage(`./assets/slots/${manifest.sister.head}`),
  loadImage(`./assets/slots/${manifest.sister.body}`),
  loadImage(`./assets/slots/${manifest.brother.head}`),
  loadImage(`./assets/slots/${manifest.brother.body}`),
]);

const C = {
  stock: '#faf3e3',
  ground: '#dde3ba',
  washA: '#cfe0a2',
  washB: '#e3e8bd',
  washC: '#c3d693',
  washSun: '#f1eab8',
  path: '#f7eed2',
  hillFar: '#6f8b55',
  hillMid: '#8aa362',
  hillNear: '#a9bf72',
  treeA: '#628246',
  treeB: '#7a9852',
  trunk: '#7a5030',
  poppy: '#ea6c38',
  gold: '#f5c63c',
  cream: '#faf2dd',
  skyBlue: '#7faec4',
  wood: '#ad7542',
};

const pathX = (z) => -0.3 + z * 0.22 + Math.sin(z * 0.17 + 0.5) * 2.2;

const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -56, x1: 56, z0: -54, z1: 34 },
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  subject: [0, 1.8],
  view: { pitch: 40, dist: 46, fov: 26, target: [0, 2.5, -1.2], closer: 1.35 },
  light: {
    key: '#ffe6b8', ki: 3.2, keyDir: [-0.8, 0.9, 0.58],
    fill: '#f4e8d0', fi: 0.95, sky: '#fff7e2', skyG: '#aab082', si: 0.48,
    leak: '#92682c', softness: 0.26, maxPenumbra: 1.4, shadowExtent: 46, distance: 95,
  },
  lens: {
    focusBand: 0.36, ramp: 0.32, maxBlur: 15, aoTint: '#604218', shadowTint: '#3b2810',
    haze: '#ece0b0', hazeStart: 30, hazeEnd: 88, hazeAmount: 0.26, greenDesat: 0.1, exposure: 0.85, contrast: 1.14,
  },
});

const rnd = P2.rng(101);
H.printGround(({ g, ppu, X, Z, washes, torn, band, ribbon, drifts }) => {
  washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
  for (const [px, pz, rx, rz] of [[-14, -10, 8.5, 5.0], [14, -8, 8.0, 4.8], [-12, 6.5, 7.5, 4.4], [13, 6.0, 7.5, 4.5]]) {
    torn(P2.shape.radial(rnd, { cx: px, cy: pz, rx, ry: rz, lobes: 6, depth: 0.15, wobble: 0.08, n: 64 }), P2.rgba(C.washSun, 0.56), 'rgba(252,246,226,0.2)');
  }
  torn(band(pathX, (z) => 1.65 + Math.sin(z * 0.4) * 0.14), C.path);
  ribbon(pathX, 0.92, P2.rgba('#fff9ea', 0.55), undefined, undefined, 0.2);
  drifts((x, y) => {
    if (rnd() < 0.7) {
      g.strokeStyle = P2.rgba('#788e4e', 0.7); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke();
    } else {
      g.fillStyle = rnd() < 0.5 ? C.gold : C.cream;
      g.beginPath(); g.arc(x, y, 2.1, 0, Math.PI * 2); g.fill();
    }
  });
});

// Meadow hills & cloud backdrops
const allPopups = [];
const paintHill = (col, dotCol) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.35); P.felt(0.42);
  P.layer((g) => { g.fillStyle = P2.mix(col, '#f8f1cc', 0.38); g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22); }, P2.mix(col, '#f8f1cc', 0.38), { lip: 0.8, shadow: 0.7 });
  P.marks('dot', { color: dotCol, alpha: 0.82, size: 0.045, density: 0.55 });
  P.innerShade(P2.shade(col, -0.48), { alpha: 0.3, blurPx: 8 });
};

for (const [hx, hz, hw, hh, hcol] of [[-21, -25, 22, 11.5, C.hillFar], [0, -27, 26, 12.2, C.hillFar], [21, -24, 22, 11.0, C.hillFar], [-12, -17, 17, 8.2, C.hillMid], [12, -16, 17, 8.4, C.hillNear]]) {
  const layers = [0, 1, 2].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.18), bumps: 3 + (k % 2) }), rnd),
    paint: paintHill(P2.shade(hcol, -0.08 + k * 0.1), k % 2 ? C.gold : C.cream),
    z: k * 0.55,
  }));
  allPopups.push(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz }));
}

// Paper clouds on stalks + slotted trees
const D = P2.draw2;
for (const [cx, cz, cw, ch, sh] of [[-12, -30, 9.5, 3.6, 10.5], [10, -31, 10.5, 3.8, 11.0]]) {
  const cPoly = P2.shape.cloud(rnd, { w: cw, h: ch, puffs: 5 }).map(([x, y]) => [x, y + sh]);
  const pts = P2.fromDrawing((g) => { D.rect(g, -0.2, 0, 0.4, sh + ch * 0.35); D.poly(g, cPoly); }, { w: cw + 0.8, h: sh + ch + 0.5, name: 'cloud' });
  allPopups.push(H.popup(pts, (P) => { P.fill('#e3dcc2'); P.layer((g) => { g.fillStyle = C.cream; g.fillRect(P.box.x0 - 0.5, sh - 0.1, P.box.w + 1, P.box.h); }, C.cream, { shadow: 0.8, lip: 1 }); }, { x: cx, z: cz, sway: 0.2 }));
}

const paintTree = (col) => (P) => {
  const { box } = P;
  P.fill(P2.shade(col, -0.14)); P.felt(0.45);
  P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.08, 0, box.w * 0.16, box.h * 0.34); }, C.trunk, { shadow: 0.8, lip: 0.6 });
  P.layer((g) => { g.fillStyle = col; g.beginPath(); g.arc(0, box.h * 0.63, box.w * 0.42, 0, Math.PI * 2); g.fill(); }, col, { shadow: 1, lip: 1 });
  P.marks('leaf', { color: P2.mix(col, '#f7eca8', 0.42), alpha: 0.72, size: 0.11, density: 0.85, region: { ...box, y0: box.h * 0.28 } });
};
for (const [tx, tz, th, tc] of [[-14.5, -9.5, 9.4, C.treeA], [-7.8, -11.5, 8.8, C.treeB], [8.5, -10.2, 9.2, C.treeA], [14.2, -7.2, 8.6, C.treeB], [-15.2, 2.2, 8.2, C.treeB], [14.6, 2.5, 8.2, C.treeA]]) {
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: th * 0.6, rx: th * 0.38, ry: th * 0.4, lobes: 7, depth: 0.14, stalk: { w: th * 0.14, base: 0 } }), rnd);
  allPopups.push(H.popup(pts, paintTree(tc), { x: tx, z: tz, cross: true, sway: 0.32 }));
}

// Paper pinwheels & wildflower clusters along the meadow slope
const makeFlowers = (sc = 1, c1 = C.gold, c2 = C.poppy) => {
  const w = 3.5 * sc, h = 2.8 * sc;
  const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 7, depth: 0.2 }), rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient('#6f8c4a', '#526b35', 0.2); P.felt(0.42);
    for (const [bx, by, br, col] of [[-0.24, 0.66, 0.18, c1], [0.04, 0.75, 0.21, c2], [0.27, 0.62, 0.17, C.cream]]) {
      P.layer((g) => {
        g.fillStyle = col;
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.ellipse(bx * box.w + Math.cos(a) * br * box.w * 0.4, by * box.h + Math.sin(a) * br * box.w * 0.36, br * box.w * 0.5, br * box.w * 0.38, a, 0, Math.PI * 2); g.fill(); }
      }, col, { shadow: 1, lip: 1 });
    }
    P.innerShade('#2a3618', { alpha: 0.3, blurPx: 6 });
  };
  return [pts, paint];
};

const pinwheelHeads = [];
for (const [px, pz, pcol] of [[-5.6, -2.2, C.skyBlue], [5.8, -1.8, C.poppy], [-6.8, 3.8, C.gold]]) {
  const postPts = P2.shape.roundedRect(0.28, 3.6, 0.06);
  const postP = H.popup(postPts, (P) => { P.fill(C.wood); P.felt(0.4); }, { x: px, z: pz });
  const wheelPts = P2.shape.radial(rnd, { cx: 0, cy: 0, rx: 1.05, ry: 1.05, lobes: 4, depth: 0.38, spiky: false, n: 80 });
  const wheelCard = makeCard(wheelPts, { paper: H.paper, seed: 41, paint: (P) => { P.fill(pcol); P.marks('stripe', { color: C.cream, alpha: 0.65, size: 0.16 }); }, folds: [] });
  wheelCard.position.set(0, 3.45, 0.12);
  postP.pivot.add(wheelCard);
  pinwheelHeads.push(wheelCard);
  allPopups.push(postP);
}

for (const [gx, gz] of [[-9.2, 0.5], [-4.8, 4.6], [5.2, 3.8], [9.4, -0.5], [-3.8, -6.5], [4.2, -6.2], [-11.5, -3.5], [11.2, 4.5], [-5.2, 11.2], [5.0, 11.4], [-2.4, 13.0], [2.8, 13.2]]) {
  clusterLayout(gx, gz, { n: 3, size: 4.4, seed: Math.abs(Math.round(gx * 13 + gz * 29)) + 1 }).forEach((c, i) => {
    if (Math.abs(c.x - pathX(c.z)) < 2.5) return;
    const [pts, paint] = makeFlowers(c.scale * (gz > 9 ? 1.32 : 1.0), i % 2 ? C.gold : C.poppy, i % 2 ? C.cream : C.gold);
    allPopups.push(H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.4, sway: 0.55 }));
  });
}

// ---- Dual-Layer Hot-Swap Siblings: Older Sister (left, slightly taller) + Younger Brother (right, holding paper airplane) ----
const sisterNode = buildDualPuppet(H.THREE, H.paper, {
  bodyImg: sisBody, headImg: sisHead,
  ...manifest.sister,
  headTilt: -0.035,
});
const sisterPopup = H.popup(null, null, { node: sisterNode, height: sisterNode.userData.totalHeight, x: -1.65, z: 1.75, yaw: 0.08, sway: 0.1 });

const brotherNode = buildDualPuppet(H.THREE, H.paper, {
  bodyImg: broBody, headImg: broHead,
  ...manifest.brother,
  headTilt: 0.04,
});
const brotherPopup = H.popup(null, null, { node: brotherNode, height: brotherNode.userData.totalHeight, x: 1.55, z: 2.05, yaw: -0.08, sway: 0.12 });

// 3D Folded Golden Paper Airplane gliding across the sunlit meadow!
const planeGroup = new H.THREE.Group();
const wingPts = [[0, 0], [1.45, 0.36], [0, 0.22]];
const wingL = makeCard(wingPts, { paper: H.paper, seed: 77, paint: (P) => { P.fill(C.gold); P.felt(0.35); }, folds: ['left'] });
const wingR = makeCard(wingPts.map(([x, y]) => [-x, y]).reverse(), { paper: H.paper, seed: 78, paint: (P) => { P.fill('#ffe066'); P.felt(0.35); }, folds: ['right'] });
wingL.rotation.x = -0.45; wingR.rotation.x = -0.45;
planeGroup.add(wingL, wingR);
H.scene.add(planeGroup);

// Living world: white paper bird flock + floating dandelion/flower petals + golden dust motes
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 12, wind: [0.92, 0.28] });
life.fallers({ count: 26, cut: 'petal', colors: [C.cream, C.gold, C.poppy], size: [0.13, 0.2], fall: [0.45, 0.75], sway: 0.65 });
life.motes({ count: 38, colors: ['#fff7c8', '#ffe699'], size: [0.03, 0.052], speed: [0.18, 0.38], height: [0.3, 2.4], rise: 0.06, glow: 1.1 });
life.flock({ size: 6, every: 7, cross: 5.5, height: 2.35, span: 36, wing: 0.28, flap: 6.2, colors: ['#ffffff', '#faf3e2'] });
const burst = life.bursts({ capacity: 36, cut: 'petal', colors: [C.gold, C.cream, C.poppy], size: [0.1, 0.16], gravity: 1.2 });

H.onStep((t, dt) => {
  life.update(dt, H.target);
  for (const w of pinwheelHeads) w.rotation.z = -t * 2.2;
  sisterNode.userData.headPivot.rotation.z = sisterNode.userData.baseTilt + Math.sin(t * 1.5) * 0.03;
  brotherNode.userData.headPivot.rotation.z = brotherNode.userData.baseTilt + Math.sin(t * 1.7 + 1.1) * 0.035;

  // Soaring paper airplane arc (1.3s .. 5.2s)
  const u = Math.max(0, Math.min(1, (t - 1.25) / 3.9));
  planeGroup.visible = t >= 1.25 && t <= 5.25;
  if (planeGroup.visible) {
    const px = 2.4 - 11.5 * u + Math.sin(u * Math.PI) * 1.5;
    const py = 4.6 + Math.sin(u * Math.PI) * 2.6 - u * 0.8;
    const pz = 2.6 - 5.5 * u + Math.sin(u * Math.PI * 1.5) * 2.2;
    planeGroup.position.set(px, py, pz);
    planeGroup.rotation.set(0.12, -0.95 + u * 0.35, Math.sin(t * 3.2) * 0.12);
    planeGroup.scale.setScalar(Math.min(1, (t - 1.25) * 4) * Math.min(1, (5.25 - t) * 3));
  }
});
H.onRestart(() => life.reset(H.target));

// Choreography: Unfold at 0.22s -> Siblings pop up at 0.85s -> Fold ENTIRE book flat at 5.15s for page-turn!
H.cue(0.22, () => allPopups.forEach((h, i) => H.fold(h, true, (i % 12) * 0.045)));
H.cue(0.85, () => {
  H.fold(sisterPopup, true, 0);
  H.fold(brotherPopup, true, 0.12);
  burst.spawn([0, 3.2, 2.0], { count: 20, speed: [0.9, 1.6], upBoost: 1.1 });
});
H.cue(5.15, () => H.setOpen(false));

const glideIn = glideSchedule({ duration: 5.0, fps: 30, holdStart: 0.9, easeIn: 1.4, easeOut: 1.5, holdEnd: 0.8 });
const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

H.setCameraController((t, dt, ctx) => {
  const u = glideIn(Math.min(t, 5.0));
  const foldOut = sm(5.05, 5.95, t); // pull camera gently back up to page angle as pieces fold flat!
  const eff = u * (1 - 0.55 * foldOut);
  const tgt = [0.0, 2.4 + 1.05 * eff, -1.0 + 2.85 * eff];
  const azim = -0.1 + 0.18 * eff;
  const pitchDeg = 40.5 - 15.5 * eff + 8.0 * foldOut;
  const dist = 45.0 - 22.8 * eff + 6.0 * foldOut;
  const pos = polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.3 });
  ctx.target.set(...tgt);
  ctx.camera.position.set(...pos);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(0.0, 3.55, 1.9);
  ctx.post.o.focusBand = 0.36 + 0.12 * eff;
  ctx.fitShadow(ctx.lights, ctx.target);
});

H.start();
