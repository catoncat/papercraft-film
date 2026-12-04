// papercraft_film / play / play_world_helpers.js
// Shared Paper-Craft Helpers: Grounded Props (with core.makeGroundShadowMesh + root sinkY), Layered Hills, Spring Bounce & Paper Wish Rings.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, layeredCard, imageCard } from 'papercraft/lib/paperkit-3d.js';

export const smootherstep = (u) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

// Auto-Landscape Stage Transform: portrait viewports rotate 90deg CW into a full-screen landscape stage immediately!
export function isStageRotated() {
  return document.body.classList.contains('is-rotated');
}
export function syncStageLayout() {
  const vw = window.innerWidth || 844, vh = window.innerHeight || 390;
  const rotated = vh > vw + 16;
  document.body.classList.toggle('is-rotated', rotated);
  const root = document.getElementById('stage-root');
  if (root) {
    root.style.width = `${rotated ? vh : vw}px`;
    root.style.height = `${rotated ? vw : vh}px`;
    root.style.transform = rotated ? 'translate(-50%, -50%) rotate(90deg)' : 'translate(-50%, -50%)';
  }
  return rotated;
}
export function getStageSize() {
  const vw = window.innerWidth || 844, vh = window.innerHeight || 390;
  return isStageRotated() ? { w: vh, h: vw } : { w: vw, h: vh };
}
export function viewportToStage(clientX, clientY) {
  if (!isStageRotated()) return { x: clientX, y: clientY };
  const vw = window.innerWidth || 390;
  return { x: clientY, y: vw - clientX };
}
export function stageToViewport(sx, sy) {
  if (!isStageRotated()) return { x: sx, y: sy };
  const vw = window.innerWidth || 390;
  return { x: vw - sy, y: sx };
}

export function paintHillCard(H, rnd, hx, hz, hw, hh, hc, layersN = 2, mixCol = '#f8f0cb') {
  const layers = Array.from({ length: layersN }, (_, k) => ({
    pts: P2.roughen(P2.shape.hill(rnd, { w: hw * (1 - k * 0.12), h: hh * (1 - k * 0.17), bumps: 3 + (k % 2) }), rnd),
    paint: (P) => {
      const { box } = P;
      const col = P2.shade(hc, -0.05 + k * 0.09);
      P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.12), 0.32); P.felt(0.36);
      P.layer((g) => {
        g.fillStyle = P2.mix(col, mixCol, 0.38);
        g.fillRect(box.x0 - 0.2, box.y1 - box.h * 0.18, box.w + 0.4, box.h * 0.22);
      }, P2.mix(col, mixCol, 0.38), { lip: 0.65, shadow: 0.55 });
      P.innerShade(P2.shade(col, -0.34), { alpha: 0.22, blurPx: 7 });
    },
    z: k * 0.48,
  }));
  return H.popup(null, null, { node: layeredCard(layers, H.cardOpts(hx, hz)), height: hh, x: hx, z: hz, level: true });
}

export function addGroundedProp(H, core, parent, popups, img, x, z, h, {
  flipX = false, yaw = 0, sway = 0.20, sinkY = -0.18,
  shadowW = 3.2, shadowD = 1.15, shadowOpacity = 0.90,
  back = 'kraft', maxPx = 1024, foldable = false, noShadow = false,
} = {}) {
  const { THREE } = H;
  const wrap = new THREE.Group();
  const card = imageCard(img, { height: h, paper: H.paper, thickness: 0.08, rim: 0, contact: 0.18, tooth: 0.34, back, flipX, maxPx });
  card.position.y = sinkY;
  if (!noShadow) {
    const sh = core.makeGroundShadowMesh(THREE, shadowW, shadowD, shadowOpacity);
    sh.position.set(0, 0.022, 0.05);
    wrap.add(sh);
  }
  wrap.add(card);
  const pop = H.popup(null, null, { node: wrap, height: h, x, z, yaw, sway, level: true });
  pop.noFoldSquash = !foldable;
  pop.reset(1); parent.add(pop.group); popups.push(pop);
  return { pop, wrap, card };
}

export function createSpringRunner() {
  const springs = [];
  const bounce = (obj, baseScale = 1, amp = 0.16, dur = 0.65) => {
    springs.push({ obj, t: 0, dur, baseScale, amp });
  };
  const step = (dt) => {
    for (let i = springs.length - 1; i >= 0; i--) {
      const sp = springs[i]; sp.t += dt;
      if (sp.t >= sp.dur) { sp.obj.scale.setScalar(sp.baseScale); springs.splice(i, 1); continue; }
      const u = sp.t / sp.dur;
      sp.obj.scale.setScalar(sp.baseScale * (1 + Math.sin(u * Math.PI * 3.5) * sp.amp * (1 - u)));
    }
  };
  return { bounce, step };
}

// Hand-Cut Cotton-Paper Scalloped Wreath + Origami Star (replaces shiny plastic TorusGeometry!)
export function createPaperWishRingTemplates(H) {
  const { THREE, paper } = H;
  const wreathSegPts = (rIn, rOut, a0, a1) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * (i / 6); pts.push([Math.cos(a) * rOut, Math.sin(a) * rOut]); }
    for (let i = 6; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / 6); pts.push([Math.cos(a) * rIn, Math.sin(a) * rIn]); }
    return pts;
  };
  const wreath = new THREE.Group();
  const nArcs = 6;
  for (let k = 0; k < nArcs; k++) {
    const a0 = (k / nArcs) * Math.PI * 2 + 0.04;
    const a1 = ((k + 1) / nArcs) * Math.PI * 2 - 0.04;
    const seg = makeCard(wreathSegPts(0.76, 1.02, a0, a1), {
      paper, thickness: 0.045, edgeWidth: 0.035, edgeColor: '#fff9ea', seed: 710 + k, back: 'mirror', folds: [],
      glowColor: '#ffe486', glow: 0.28,
      paint: (P) => {
        P.gradient(k % 2 ? '#fbe28c' : '#f7cf62', '#dc9d2c', 0.35);
        P.felt(0.32);
        P.innerShade('#8c5612', { alpha: 0.18, blurPx: 4 });
      },
    });
    wreath.add(seg);
  }
  const starPts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? 0.34 : 0.15;
    starPts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const star = makeCard(starPts, {
    paper, thickness: 0.035, edgeWidth: 0.025, edgeColor: '#fffdf4', seed: 720, back: 'mirror', folds: [],
    glowColor: '#ffec98', glow: 0.52,
    paint: (P) => { P.gradient('#fff3b0', '#e5a422', 0.35); P.felt(0.24); },
  });
  return { wreathTemplate: wreath, starTemplate: star };
}
