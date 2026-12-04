// Chapter 2 · 森林星光记号 ("我们在大树下，藏好一枚星光记号 / 无论走多远，回头总有等你的地方")
// Duration: 6.2s — 0..0.32s flat forest sheet -> 0.32..1.7s pop-up Ancient Star-Marked Oak & Siblings -> dolly-in!
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { extrudedLayerStack, layeredCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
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
  stock: '#f8f1df',
  ground: '#c6d3a4',
  washA: '#adc088',
  washB: '#c5d29e',
  washC: '#9cb278',
  washSun: '#e5e0ab',
  path: '#f2e6c4',
  oakLeaf: '#4c6e3b',
  oakLight: '#6f914e',
  pineA: '#3e5e38',
  pineB: '#537544',
  bark: '#6e472a',
  barkDark: '#4d2f1a',
  starGold: '#ffd454',
  starRim: '#fff3ba',
  fern: '#698a48',
  berry: '#df5b34',
  cream: '#faf2dc',
};

const pathX = (z) => 0.2 - z * 0.18 + Math.sin(z * 0.19 + 1.1) * 1.9;

const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -56, x1: 56, z0: -54, z1: 34 },
  autoOpen: false,
  roam: true,
  crossTurn: 38,
  flapVoicing: FLAP_PRESETS?.warm || null,
  subject: [0, 2.0],
  view: { pitch: 41, dist: 46, fov: 26, target: [0, 2.8, -1.0], closer: 1.35 },
  light: {
    key: '#ffdfaa', ki: 3.3, keyDir: [-0.78, 0.84, 0.62],
    fill: '#e8dec8', fi: 0.9, sky: '#fff3d6', skyG: '#89966c', si: 0.48,
    leak: '#7c5924', softness: 0.28, maxPenumbra: 1.45, shadowExtent: 46, distance: 95,
  },
  lens: {
    focusBand: 0.36, ramp: 0.32, maxBlur: 16, aoTint: '#4d3614', shadowTint: '#2f220d',
    haze: '#dce0ae', hazeStart: 28, hazeEnd: 84, hazeAmount: 0.3, greenDesat: 0.14, exposure: 0.86, contrast: 1.15,
  },
});

const rnd = P2.rng(202);
H.printGround(({ g, ppu, X, Z, washes, torn, band, ribbon, drifts }) => {
  washes([C.washA, C.washB, C.washC, C.washSun, C.washA]);
  // Sun-dappled forest clearing around the ancient oak
  torn(P2.shape.radial(rnd, { cx: 0, cy: -1.2, rx: 8.5, ry: 5.8, lobes: 7, depth: 0.12, wobble: 0.06, n: 72 }), P2.rgba(C.washSun, 0.62), 'rgba(250,244,220,0.25)');
  torn(band(pathX, (z) => 1.5 + Math.sin(z * 0.45) * 0.14), C.path);
  ribbon(pathX, 0.82, P2.rgba('#fbf3dc', 0.5), undefined, undefined, 0.2);
  drifts((x, y) => {
    if (rnd() < 0.72) {
      g.strokeStyle = P2.rgba('#5f7840', 0.68); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 4); g.stroke();
    } else {
      g.fillStyle = rnd() < 0.5 ? C.cream : C.starGold;
      g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill();
    }
  });
});

const ringPopups = [];
const D = P2.draw2;

// Backdrop mossy ridges closing top of frame
const paintRidge = (col) => (P) => {
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.16), 0.3); P.felt(0.45);
  P.marks('leaf', { color: P2.mix(col, '#e8e29e', 0.32), alpha: 0.55, size: 0.07, density: 0.7 });
  P.innerShade('#243318', { alpha: 0.35, blurPx: 8 });
};
for (const [hx, hz, hw, hh, hc] of [[-20, -24, 22, 12.0, C.pineA], [0, -26, 26, 13.0, C.pineA], [20, -24, 22, 11.8, C.pineB], [-13, -17, 16, 8.8, C.pineB], [13, -17, 16, 8.8, C.oakLeaf]]) {
  const layers = [0, 1].map((k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.14), h: hh * (1 - k * 0.18), bumps: 4 }), rnd),
    paint: paintRidge(P2.shade(hc, k * 0.12)),
    z: k * 0.6,
  }));
  ringPopups.push(H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz, 1, null, 1)), height: hh, x: hx, z: hz }));
}

// ---- LANDMARK: The Giant Secret Star-Marked Oak Tree at (0, -2.4) ----
const oakH = 12.6, oakW = 11.2;
const oakPts = P2.roughen(
  P2.shape.radial(rnd, { cx: 0, cy: oakH * 0.64, rx: oakW * 0.48, ry: oakH * 0.38, lobes: 9, depth: 0.13, stalk: { w: 2.35, base: 0 } }),
  rnd
);
const paintOak = (P) => {
  const { box } = P;
  P.fill(P2.shade(C.oakLeaf, -0.12)); P.felt(0.48);
  // Broad warm cedar-bark trunk
  P.layer((g) => {
    g.fillStyle = C.bark;
    g.beginPath();
    g.moveTo(-1.35, 0); g.lineTo(1.35, 0); g.lineTo(1.05, oakH * 0.42); g.lineTo(-1.05, oakH * 0.42); g.closePath();
    g.fill();
  }, C.bark, { shadow: 0.9, lip: 0.8 });
  P.marks('hatch', { color: C.barkDark, alpha: 0.42, size: 0.08, angle: 1.45, region: { x0: -1.3, x1: 1.3, y0: 0, y1: oakH * 0.38, w: 2.6, h: oakH * 0.38 } });
  // Lush layered canopy tiers
  P.layer((g) => {
    g.fillStyle = C.oakLeaf;
    g.beginPath(); g.arc(0, oakH * 0.65, oakW * 0.43, 0, Math.PI * 2); g.fill();
  }, C.oakLeaf, { shadow: 1, lip: 1 });
  P.layer((g) => {
    g.fillStyle = C.oakLight;
    g.beginPath(); g.arc(-0.6, oakH * 0.69, oakW * 0.31, 0, Math.PI * 2); g.fill();
  }, C.oakLight, { shadow: 0.9, lip: 1 });
  P.marks('leaf', { color: '#cde089', alpha: 0.72, size: 0.09, density: 0.85, region: { ...box, y0: oakH * 0.34 } });
  // Glowing carved Star plaque halo on trunk
  P.glow((gc) => {
    gc.beginPath(); gc.arc(0, 2.55, 0.72, 0, Math.PI * 2); gc.fill();
  });
  P.innerShade('#1f2e14', { alpha: 0.36, blurPx: 9 });
};
const oakPopup = H.popup(oakPts, paintOak, { x: 0, z: -2.5, cross: 'half', sway: 0.18 });
H.glowing(oakPopup.group);

// 3D Stepped Die-Cut Golden Star Mark (`extrudedLayerStack`) mounted proud on the Oak's trunk + warm practical lamp!
const starPts = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 === 0 ? 0.68 : 0.31;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const starRelief = extrudedLayerStack(starPts, {
  paper: H.paper,
  layers: [
    { depth: 0.09, color: '#d99826', scale: 1.15 },
    { depth: 0.09, color: C.starGold, scale: 0.92 },
    { depth: 0.08, color: C.starRim, scale: 0.58 },
  ],
});
starRelief.position.set(0, 2.55, 0.22);
oakPopup.pivot.add(starRelief);
H.lamp(0, 2.7, -1.6, 1.1, 12);

// Surrounding woodland pines, ferns, mushrooms & berries
const paintPine = (col) => (P) => {
  const { box } = P;
  P.fill(P2.shade(col, -0.15)); P.felt(0.45);
  P.layer((g) => { g.fillStyle = C.bark; g.fillRect(-box.w * 0.09, 0, box.w * 0.18, box.h * 0.24); }, C.bark, { shadow: 0.8 });
  for (let k = 0; k < 3; k++) {
    const y0 = box.h * (0.2 + k * 0.22), w = box.w * (0.48 - k * 0.09);
    P.layer([[-w, y0], [w, y0], [0, y0 + box.h * 0.34]], P2.shade(col, k * 0.08), { shadow: 1, lip: 1, rim: 0.5 });
  }
};
for (const [tx, tz, th, tc] of [[-12.5, -8.5, 10.2, C.pineA], [-8.2, -11.2, 9.6, C.pineB], [8.4, -10.8, 9.8, C.pineA], [12.8, -8.0, 10.4, C.pineB], [-14.8, 1.5, 9.0, C.pineB], [14.5, 1.8, 9.2, C.pineA]]) {
  const pts = P2.fromDrawing((g) => {
    D.rect(g, -th * 0.06, 0, th * 0.12, th * 0.26);
    for (let k = 0; k < 3; k++) D.poly(g, [[-th * (0.3 - k * 0.05), th * (0.2 + k * 0.22)], [th * (0.3 - k * 0.05), th * (0.2 + k * 0.22)], [0, th * (0.54 + k * 0.22)]]);
  }, { w: th * 0.68, h: th + 0.3, name: 'pine' });
  ringPopups.push(H.popup(pts, paintPine(tc), { x: tx, z: tz, cross: true, sway: 0.26 }));
}

const makeMushroomPatch = (sc = 1) => {
  const w = 3.2 * sc, h = 2.4 * sc;
  const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 6, depth: 0.2 }), rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient('#638243', '#46602d', 0.2); P.felt(0.42);
    for (const [mx, my, mr, mc] of [[-0.22, 0.55, 0.22, C.berry], [0.18, 0.64, 0.25, '#e89b38']]) {
      P.layer((g) => { g.fillStyle = C.cream; g.fillRect((mx - 0.05) * box.w, 0.12 * box.h, 0.1 * box.w, my * box.h * 0.8); }, C.cream, { shadow: 0.7 });
      P.layer((g) => { g.fillStyle = mc; g.beginPath(); g.arc(mx * box.w, my * box.h, mr * box.w, 0, Math.PI); g.fill(); }, mc, { shadow: 1, lip: 1 });
    }
    P.marks('dot', { color: C.cream, alpha: 0.85, size: 0.045, density: 0.5 });
  };
  return [pts, paint];
};

for (const [gx, gz] of [[-7.5, -1.2], [7.6, -1.0], [-5.6, 4.2], [5.8, 4.0], [-9.8, 5.2], [9.6, 5.0], [-4.5, 10.8], [4.6, 11.0], [-2.0, 12.8], [2.4, 13.0]]) {
  clusterLayout(gx, gz, { n: 3, size: 4.2, seed: Math.abs(Math.round(gx * 19 + gz * 23)) + 3 }).forEach((c) => {
    if (Math.hypot(c.x, c.z - 1.2) < 3.6) return;
    const [pts, paint] = makeMushroomPatch(c.scale * (gz > 9 ? 1.3 : 1.0));
    ringPopups.push(H.popup(pts, paint, { x: c.x, z: c.z, yaw: c.yaw * 0.4, sway: 0.45 }));
  });
}

// ---- Dual-Layer Hot-Swap Siblings flanking the Star-Marked Ancient Oak! ----
const sisterNode = buildDualPuppet(H.THREE, H.paper, {
  bodyImg: sisBody, headImg: sisHead,
  ...manifest.sister,
  headTilt: 0.03,
});
const sisterPopup = H.popup(null, null, { node: sisterNode, height: sisterNode.userData.totalHeight, x: -2.15, z: 1.35, yaw: 0.12, sway: 0.1 });

const brotherNode = buildDualPuppet(H.THREE, H.paper, {
  bodyImg: broBody, headImg: broHead,
  ...manifest.brother,
  headTilt: -0.04,
});
const brotherPopup = H.popup(null, null, { node: brotherNode, height: brotherNode.userData.totalHeight, x: 2.15, z: 1.55, yaw: -0.12, sway: 0.12 });

// Living woodland: drifting golden-green leaves, glowing star-spores/fireflies around the tree, fluttering butterflies
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 34, wind: [0.75, 0.25] });
life.fallers({ count: 28, cut: 'leaf', colors: ['#9ab864', '#e8c858', '#6f914e'], size: [0.15, 0.23], fall: [0.42, 0.72], sway: 0.65 });
life.motes({ count: 48, colors: ['#ffe88c', '#fff6c4'], size: [0.035, 0.06], speed: [0.15, 0.34], height: [0.28, 2.3], rise: 0.08, glow: 1.25 });
life.flyers({ count: 6, colors: [C.starRim, '#f5d062'], size: 0.18, roam: 1.3, height: [0.5, 1.3], anchors: [[-2, 1], [2, 1], [0, -1.5]] });
const starBurst = life.bursts({ capacity: 40, cut: 'flake', colors: [C.starGold, C.starRim, '#ffffff'], size: [0.09, 0.15], gravity: 0.9, glow: 1.15 });

H.onStep((t, dt) => {
  life.update(dt, H.target);
  starRelief.rotation.z = Math.sin(t * 1.6) * 0.06;
  sisterNode.userData.headPivot.rotation.z = sisterNode.userData.baseTilt + Math.sin(t * 1.45 + 0.4) * 0.03;
  brotherNode.userData.headPivot.rotation.z = brotherNode.userData.baseTilt + Math.sin(t * 1.65 + 1.8) * 0.035;
});
H.onRestart(() => life.reset(H.target));

// Choreography: Flat at 0..0.3s (right after page-turn wipe!) -> Forest & Star Oak spring open -> Siblings pop up!
H.cue(0.3, () => ringPopups.forEach((h, i) => H.fold(h, true, (i % 10) * 0.05)));
H.cue(0.55, () => H.fold(oakPopup, true, 0));
H.cue(0.95, () => {
  H.fold(sisterPopup, true, 0);
  H.fold(brotherPopup, true, 0.14);
  starBurst.spawn([0, 2.6, -1.8], { count: 24, speed: [0.8, 1.5], upBoost: 1.1 });
});

const glide = glideSchedule({ duration: 6.2, fps: 30, holdStart: 1.15, easeIn: 1.6, easeOut: 1.8, holdEnd: 1.4 });
H.setCameraController((t, dt, ctx) => {
  const u = glide(Math.min(t, 6.2));
  const tgt = [0.0, 2.75 + 0.72 * u, -0.8 + 2.15 * u];
  const azim = 0.12 - 0.2 * u;
  const pitchDeg = 40.5 - 15.8 * u;
  const dist = 45.5 - 22.8 * u;
  const pos = polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.3 });
  ctx.target.set(...tgt);
  ctx.camera.position.set(...pos);
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(0.0, 3.45, 1.45);
  ctx.post.o.focusBand = 0.36 + 0.14 * u;
  ctx.fitShadow(ctx.lights, ctx.target);
});

H.start();
