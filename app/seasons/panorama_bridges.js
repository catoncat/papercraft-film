// papercraft_film / seasons / panorama_bridges.js
// Option A: 3D Multi-Depth Panorama Seam Bridges + Camera-Synchronized Sky-Poem Paper Airplane Trajectory.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { ACT_STRIDE_X } from './seasons_core.js';
import { createHeroPaperPlane } from './paper_plane_trail.js';

export const PLANE_LAUNCH_T = 1.15;
export const PLANE_STAR_T   = 31.40; // Exact crystal wind-chime beat (`26.30 + 5.10`)
export const PLANE_EXIT_T   = 33.85;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

function interpHermiteKnots(knots, t) {
  if (t <= knots[0].t) return knots[0].p.slice();
  if (t >= knots[knots.length - 1].t) return knots[knots.length - 1].p.slice();
  let i = 0;
  while (i < knots.length - 2 && t >= knots[i + 1].t) i++;
  const k0 = knots[Math.max(0, i - 1)], k1 = knots[i], k2 = knots[i + 1], k3 = knots[Math.min(knots.length - 1, i + 2)];
  const dt = Math.max(1e-4, k2.t - k1.t);
  const u = clamp((t - k1.t) / dt, 0, 1), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const velAt = (ka, kb, kc) => {
    const dta = Math.max(1e-3, kc.t - ka.t);
    return [(kc.p[0] - ka.p[0]) / dta, (kc.p[1] - ka.p[1]) / dta, (kc.p[2] - ka.p[2]) / dta];
  };
  const v1 = i === 0 ? velAt(k1, k1, k2) : velAt(k0, k1, k2);
  const v2 = i === knots.length - 2 ? velAt(k1, k2, k2) : velAt(k1, k2, k3);
  return [
    h00 * k1.p[0] + h10 * dt * v1[0] + h01 * k2.p[0] + h11 * dt * v2[0],
    h00 * k1.p[1] + h10 * dt * v1[1] + h01 * k2.p[1] + h11 * dt * v2[1],
    h00 * k1.p[2] + h10 * dt * v1[2] + h01 * k2.p[2] + h11 * dt * v2[2],
  ];
}

const S1 = ACT_STRIDE_X;     // 52  (Summer)
const S2 = ACT_STRIDE_X * 2; // 104 (Autumn)
const S3 = ACT_STRIDE_X * 3; // 156 (Winter)

// 100% Monotonically Forward-Right Launch (`dx/dt > 0`) + Natural ~18° Glide Arc from Brother's Outstretched Hand!
// Bridge sits at `x = -3.05`, Brother's `bro_throw` raised hand tip is at `[-1.42, 5.06, 0.94]`:
const BASE_FLIGHT_KNOTS = [
  { t: 1.15,  p: [ -1.42, 5.06,  0.94] },
  { t: 1.70,  p: [  0.95, 5.82,  1.32] },
  { t: 2.55,  p: [  3.85, 6.72,  1.78] },
  { t: 3.75,  p: [  6.25, 7.12,  1.95] },
  { t: 4.90,  p: [  7.65, 6.84,  1.82] },
  { t: 5.90,  p: [  8.20, 6.45,  1.65] },
  // Panorama Glide 1 (`5.90..8.60s`, mid `7.25s` at `x = 26`): Plane leads the camera right in the middle-right sky!
  { t: 7.25,  p: [ 28.20, 6.68,  1.95] },
  { t: 8.35,  p: [S1 - 5.2,  7.16,  2.35] },
  // Act 2 · Summer: Brushes open Summer's sky poem (`8.35..10.55s`), then cruises over the turquoise bay into Seam 2!
  { t: 10.55, p: [S1 + 5.8,  7.02,  2.15] },
  { t: 13.00, p: [S1 + 6.3,  6.15, -1.60] },
  { t: 15.40, p: [S1 + 7.4,  6.30,  1.65] },
  // Panorama Glide 2 (`15.40..18.10s`, mid `16.75s` at `x = 78`): Smoothly leads camera into Autumn!
  { t: 16.75, p: [ 80.00, 6.68,  1.95] },
  { t: 17.85, p: [S2 - 5.0,  7.20,  2.35] },
  // Act 3 · Autumn: Brushes open Autumn's sky poem (`17.85..19.60s`), then swoops overhead knocking loose golden ginkgo leaf!
  { t: 19.60, p: [S2 + 5.4,  7.02,  2.15] },
  { t: 20.35, p: [S2 + 0.15, 5.18,  1.75] },
  { t: 21.55, p: [S2 + 4.20, 5.65,  1.45] },
  { t: 23.15, p: [S2 + 5.60, 6.05, -1.10] },
  { t: 24.50, p: [S2 + 7.20, 6.30,  1.65] },
  // Panorama Glide 3 (`24.50..27.20s`, mid `25.85s` at `x = 130`): Leads camera past velvet curtain into Winter!
  { t: 25.85, p: [131.80, 6.75,  1.95] },
  { t: 26.95, p: [S3 - 4.8,  7.45,  2.15] },
  // Act 4 · Winter: Brushes open Winter's sky poem (`26.95..29.15s`), then arcs into Christmas treetop star (`31.40s`)!
  { t: 29.15, p: [S3 + 5.6,  7.28,  1.95] },
  { t: 30.35, p: [S3 + 0.4,  6.55,  1.15] },
  { t: 31.40, p: [S3 - 3.52, 6.38,  0.14] },
  { t: 32.55, p: [S3 + 2.40, 7.05, -7.80] },
  { t: 33.85, p: [S3 + 11.8, 8.25, -19.5] },
];

export function evalWorldPlanePos(globalT) {
  const t = clamp(globalT, PLANE_LAUNCH_T, PLANE_EXIT_T);
  const base = interpHermiteKnots(BASE_FLIGHT_KNOTS, t);

  // Playful 360° overhead ginkgo-leaf loop right after brushing open Autumn's poem (`19.70s .. 21.15s`)
  if (t > 19.70 && t < 21.15) {
    const u = (t - 19.70) / 1.45;
    const env = Math.sin(u * Math.PI);
    const ang = u * Math.PI * 2;
    base[0] += Math.sin(ang) * 1.42 * env;
    base[1] += (1 - Math.cos(ang)) * 0.36 * env * env;
    base[2] -= (1 - Math.cos(ang)) * 0.70 * env * env;
  }
  return base;
}

// Natural hand-matched launch scale (`0.40x`, matching `bro_cool_aim.png`!) -> nimble `0.55x` (~1.0m) in sky!
export function evalWorldPlaneScale(globalT) {
  if (globalT <= PLANE_LAUNCH_T) return 0.40;
  const grow = 0.40 + 0.15 * sm((globalT - PLANE_LAUNCH_T) / 0.85);
  const fadeOut = globalT > PLANE_EXIT_T - 0.70 ? clamp((PLANE_EXIT_T - globalT) / 0.70, 0.03, 1) : 1;
  return grow * fadeOut;
}

export function createWorldPaperPlane(H) {
  const rig = createHeroPaperPlane(H, {
    scale: 1.0,
    trailPoints: 36,
    ribbonWidth: 0.15,
    ribbonColor: '#fffef9',
    ribbonOpacity: 0.86,
  });
  H.scene.add(rig.group);

  const update = (globalT) => {
    const vis = globalT >= PLANE_LAUNCH_T && globalT <= PLANE_EXIT_T;
    const sc = evalWorldPlaneScale(globalT);
    const pos = rig.updateFromCurve(evalWorldPlanePos, clamp(globalT, PLANE_LAUNCH_T, PLANE_EXIT_T), {
      visible: vis,
      planeScale: sc,
      trailSpanSec: 0.56,
      minT: PLANE_LAUNCH_T,
      bankBoost: (globalT > 19.6 && globalT < 21.3) ? 1.15 : 0.88,
    });
    return vis ? pos : (globalT < PLANE_LAUNCH_T ? [-1.42, 5.06, 0.94] : [S3 + 11.5, 12.4, -20.5]);
  };

  return { rig, update, reset: () => rig.hide() };
}

function makeStarPts(rOut, rIn = rOut * 0.45) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export async function buildPanoramaBridges(H, core) {
  const V = '?v=39';
  const [imgMag, imgCloudBoat, imgCoral, imgGinkgoTree, imgGinkgoLeaf] = await Promise.all([
    core.loadImage(`./assets/props/spring_magnolia_tree.png${V}`),
    core.loadImage(`./assets/props/spring_cloud_sailboat.png${V}`),
    core.loadImage(`./assets/props/summer_coral.png${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_tree.png${V}`),
    core.loadImage(`./assets/props/autumn_ginkgo_leaf.png${V}`),
  ]);

  const root = new H.THREE.Group();
  root.name = 'panorama_bridges';
  H.scene.add(root);
  const popups = [];
  const zones = [new H.THREE.Group(), new H.THREE.Group(), new H.THREE.Group()];
  zones.forEach((z) => root.add(z));

  const addPopTo = (zIdx, h) => {
    h.noFoldSquash = true;
    h.reset(1);
    zones[zIdx].add(h.group);
    popups.push(h);
    return h;
  };
  const makeGroundedTreeNode = (img, h, sinkY = -0.26, flipX = false, sw = 3.2) => {
    const wrap = new H.THREE.Group();
    const sh = core.makeGroundShadowMesh(H.THREE, sw, sw * 0.36, 0.86);
    sh.position.y = 0.026;
    const card = imageCard(img, { height: h, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.14, tooth: 0.34, back: 'kraft', flipX });
    card.position.y = sinkY;
    wrap.add(sh, card);
    return wrap;
  };
  const rnd = P2.rng(7711);

  const paintBridgeHill = (col) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.12), 0.32); P.felt(0.38);
    P.layer((g) => {
      g.fillStyle = P2.mix(col, '#fbf3dc', 0.38);
      g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22);
    }, P2.mix(col, '#fbf3dc', 0.38), { lip: 0.65, shadow: 0.55 });
    P.innerShade(P2.shade(col, -0.36), { alpha: 0.22, blurPx: 7 });
  };

  // SEAM 1 (`x = 26`): Spring Blossom Meadow -> Summer Turquoise Coast
  for (const [hx, hz, hw, hh, col] of [[24.5, -27.5, 22, 3.8, '#7fa47e'], [28.5, -19.5, 17, 3.1, '#85bab0']]) {
    const layers = [0, 1].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.16), bumps: 3 + k }), rnd),
      paint: paintBridgeHill(P2.shade(col, k * 0.08)), z: k * 0.45,
    }));
    addPopTo(0, H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz)), height: hh, x: hx, z: hz, level: true }));
  }
  addPopTo(0, H.popup(null, null, { node: makeGroundedTreeNode(imgMag, 6.9, -0.22, false, 2.8), height: 6.9, x: 22.4, z: -7.8, yaw: 0.06, sway: 0.20 }));
  addPopTo(0, H.popup(null, null, { node: makeGroundedTreeNode(imgCoral, 3.9, -0.20, false, 2.2), height: 3.9, x: 30.8, z: -6.2, yaw: -0.08, sway: 0.12 }));
  for (const [cx, cz, cw, ch, col] of [[24.2, 8.2, 5.4, 1.45, '#fcf7e8'], [28.6, 8.8, 5.8, 1.55, '#eef8f8']]) {
    const pts = P2.roughen(P2.shape.mound(rnd, { w: cw, h: ch, lobes: 6, depth: 0.18 }), rnd);
    addPopTo(0, H.popup(pts, (P) => { P.gradient(col, P2.shade(col, -0.08), 0.25); P.felt(0.32); }, { x: cx, z: cz, sway: 0.15 }));
  }
  const bridgeSailCard = imageCard(imgCloudBoat, { height: 3.45, paper: H.paper, thickness: 0.07, rim: 0, contact: 0, tooth: 0.32, back: 'kraft' });
  bridgeSailCard.position.y = 3.85;
  const bridgeSailWrap = new H.THREE.Group(); bridgeSailWrap.add(bridgeSailCard);
  const bridgeSailPop = addPopTo(0, H.popup(null, null, { node: bridgeSailWrap, height: 7.3, x: 24.5, z: -15.2, level: true }));

  // SEAM 2 (`x = 78`): Summer Coast -> Autumn Golden Ginkgo Valley
  for (const [hx, hz, hw, hh, col] of [[76.5, -27.5, 22, 4.1, '#98bdb0'], [80.5, -19.5, 18, 3.2, '#cabd92']]) {
    const layers = [0, 1].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.16), bumps: 3 + k }), rnd),
      paint: paintBridgeHill(P2.shade(col, k * 0.08)), z: k * 0.45,
    }));
    addPopTo(1, H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz)), height: hh, x: hx, z: hz, level: true }));
  }
  addPopTo(1, H.popup(null, null, { node: makeGroundedTreeNode(imgGinkgoTree, 8.8, -0.32, false, 3.8), height: 8.8, x: 80.8, z: -5.4, yaw: 0.08, sway: 0.22 }));
  const seamLeaves = [
    [74.5, 9.4, 1.15, 0.2], [78.2, 10.2, 1.25, 1.9], [81.6, 8.8, 1.05, 3.6], [76.8, -2.5, 0.85, 1.1],
  ].map(([lx, lz, sc, ph]) => {
    const m = imageCard(imgGinkgoLeaf, { height: sc, paper: H.paper, thickness: 0.03, rim: 0, contact: 0, tooth: 0.30, back: 'mirror', maxPx: 256 });
    zones[1].add(m);
    return { mesh: m, lx, lz, ph };
  });

  // SEAM 3 (`x = 130`): Autumn Golden Dusk -> Winter Starry Christmas Theater
  for (const [hx, hz, hw, hh, col] of [[128.0, -25.5, 22, 4.4, '#7d726f'], [133.5, -17.5, 19, 3.6, '#393872']]) {
    const layers = [0, 1].map((k) => ({
      pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.16), bumps: 3 + k }), rnd),
      paint: paintBridgeHill(P2.shade(col, k * 0.10)), z: k * 0.45,
    }));
    addPopTo(2, H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz)), height: hh, x: hx, z: hz, level: true }));
  }
  addPopTo(2, H.popup(null, null, { node: makeGroundedTreeNode(imgGinkgoTree, 8.4, -0.32, true, 3.6), height: 8.4, x: 124.2, z: -6.8, yaw: -0.08, sway: 0.18 }));
  const seamStars = [[128.5, 4.6, -2.2, 0.30], [132.4, 5.2, 1.4, 0.34], [136.8, 4.1, -1.2, 0.28], [139.6, 5.4, 2.2, 0.32]].map(([sx, sy, sz, sr], idx) => {
    const sCard = makeCard(makeStarPts(sr), {
      paper: H.paper, seed: 910 + idx, thickness: 0.04, edgeWidth: 0.035, edgeColor: '#f7f0e0', back: 'mirror', folds: [],
      glowColor: '#ffe07a', glow: 0.32,
      paint: (P) => { P.gradient('#ffe985', '#d49422', 0.38); P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, sr * 0.45, 0, Math.PI * 2); gc.fill(); }); },
    });
    H.glowing(sCard);
    const wrap = new H.THREE.Group(); sCard.position.y = sy; wrap.add(sCard);
    addPopTo(2, H.popup(null, null, { node: wrap, height: sy + sr, x: sx, z: sz, level: true }));
    return { mesh: sCard, baseY: sy, ph: idx * 1.3 };
  });

  const seamCenters = [26, 78, 130];
  const update = (globalT, camTargetX) => {
    zones.forEach((z, idx) => { z.visible = Math.abs(seamCenters[idx] - camTargetX) < 46; });
    if (zones[0].visible) {
      bridgeSailPop.group.position.x = 22.5 + clamp((globalT - 4.5) * 1.45, 0, 11.5);
      bridgeSailCard.position.y = 3.85 + Math.sin(globalT * 1.3) * 0.15;
    }
    if (zones[1].visible) {
      for (const lf of seamLeaves) {
        const cyc = ((globalT * 0.95 + lf.ph) % 5.0) / 5.0;
        lf.mesh.position.set(lf.lx - 3.5 + cyc * 9.5, 5.2 - cyc * 3.8 + Math.sin(cyc * Math.PI * 2) * 0.3, lf.lz);
        lf.mesh.rotation.set(0.3 + cyc * 1.5, cyc * 2.1, Math.cos(globalT * 1.7 + lf.ph) * 0.4);
      }
    }
    if (zones[2].visible) {
      for (const st of seamStars) {
        st.mesh.position.y = st.baseY + Math.sin(globalT * 1.7 + st.ph) * 0.14;
        st.mesh.rotation.z = Math.sin(globalT * 0.95 + st.ph) * 0.09;
      }
    }
  };

  return { group: root, popups, update };
}
