// papercraft_film / seasons / stage_primitives.js
// Shared 3D Papercraft Stage Geometry Primitives (Single Source of Truth for Film `seasons/*` & Interactive `play/*`).
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { paperMaterial, makeCard } from 'papercraft/lib/paperkit-3d.js';

export const SPRING_BRIDGE_SPEC = { x: -3.05, z: 0.70, span: 12.0, width: 3.50, crownH: 1.85 };
export const SPRING_BANK_PATHS = {
  left: [[-25.0, 2.5], [-16.0, 1.5], [-9.05, 0.72]],
  right: [[2.95, 0.68], [12.5, -0.1], [25.0, -1.5]],
};
export const springStreamX = (z) => SPRING_BRIDGE_SPEC.x - (z - SPRING_BRIDGE_SPEC.z) * 0.24 + Math.sin((z - SPRING_BRIDGE_SPEC.z) * 0.16) * 0.95;
export const springStreamDist = (x, z) => Math.abs(x - springStreamX(z)) * 0.94;

export const WINTER_STAGE_SPEC = {
  treeX: -3.45,
  treeZ: -0.35,
  treeH: 6.95,
  starYFrac: 0.9132,
  starLocalY: +(6.95 * 0.9132).toFixed(3),
  heroX: 1.85,
  heroZ: 0.95,
  heroH: 5.15,
};

export function buildMoonBridge(H, {
  detailedArch = true,
  plankOverlap = 1.06,
  plankThickness = 0.065,
  plankYOff = 0.048,
  postW = 0.20,
} = {}) {
  const { THREE, paper } = H;
  const g = new THREE.Group();
  const hs = SPRING_BRIDGE_SPEC.span / 2;
  const hw = SPRING_BRIDGE_SPEC.width / 2;
  const Hc = SPRING_BRIDGE_SPEC.crownH;
  const deckY = (u) => Math.max(0, Hc * (1 - (u / hs) * (u / hs)));
  const slopeAt = (u) => (-2 * Hc * u) / (hs * hs);
  const archW = hs * 0.62;
  const archH = Hc * 0.74;
  const wood = '#b57840';
  const woodDark = '#7d4d25';

  const vaultPts = [[-hs * 1.02, 0], [-archW, 0]];
  for (let i = 1; i < 24; i++) {
    const a = Math.PI - (Math.PI * i) / 24;
    vaultPts.push([Math.cos(a) * archW, Math.sin(a) * archH]);
  }
  vaultPts.push([archW, 0], [hs * 1.02, 0]);
  for (let i = 32; i >= 0; i--) {
    const u = -hs * 1.02 + (2 * hs * 1.02 * i) / 32;
    vaultPts.push([u, deckY(u) + 0.02]);
  }
  const vaultGeo = new THREE.ExtrudeGeometry(
    new THREE.Shape(vaultPts.map(([x, y]) => new THREE.Vector2(x, y))),
    { depth: SPRING_BRIDGE_SPEC.width, bevelEnabled: false, curveSegments: 1 },
  );
  vaultGeo.translate(0, 0, -hw);
  const vaultMap = paper.map.clone();
  vaultMap.repeat.set(3, 3);
  vaultMap.needsUpdate = true;
  const vaultMesh = new THREE.Mesh(vaultGeo, paperMaterial({ color: woodDark, map: vaultMap }));
  vaultMesh.castShadow = vaultMesh.receiveShadow = true;
  g.add(vaultMesh);

  const nPlanks = 21;
  const segSpan = SPRING_BRIDGE_SPEC.span / nPlanks;
  for (let i = 0; i < nPlanks; i++) {
    const u = -hs + (i + 0.5) * segSpan;
    const y = deckY(u);
    const ang = Math.atan(slopeAt(u));
    const pHalf = ((segSpan / Math.cos(ang)) * plankOverlap) * 0.5;
    const col = i % 2 === 0 ? wood : P2.shade(wood, -0.07);
    const card = makeCard([[-pHalf, -hw], [pHalf, -hw], [pHalf, hw], [-pHalf, hw]], {
      paper, thickness: plankThickness, edgeWidth: 0.038, seed: 210 + i, back: 'kraft', folds: [],
      paint: (P) => {
        P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.10), 0.4);
        P.felt(0.44);
        if (detailedArch) P.innerShade(woodDark, { alpha: 0.20, blurPx: 5 });
      },
    });
    card.rotation.x = -Math.PI / 2;
    const piv = new THREE.Group();
    piv.position.set(u, y + plankYOff, 0);
    piv.rotation.z = ang;
    piv.add(card);
    g.add(piv);
  }

  // Low `0.32m` curb so sibling shoes and wooden plank deck remain 100% unobstructed.
  const railH = 0.32;
  for (const [sg, zSign] of [[1, 1], [-1, -1]]) {
    const pts = [[-hs * 1.04, 0], [-archW, 0]];
    for (let i = 1; i < 24; i++) {
      const a = Math.PI - (Math.PI * i) / 24;
      pts.push([Math.cos(a) * archW, Math.sin(a) * archH]);
    }
    pts.push([archW, 0], [hs * 1.04, 0]);
    for (let i = 32; i >= 0; i--) {
      const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32;
      pts.push([u, deckY(u) + railH * (Math.abs(u) > hs ? 0.80 : 1)]);
    }
    const sideCard = makeCard(pts, {
      paper, thickness: 0.075, edgeWidth: 0.05, seed: sg > 0 ? 241 : 242, back: 'mirror', folds: ['bottom'],
      paint: (P) => {
        P.gradient(P2.shade(wood, 0.10), P2.shade(wood, -0.15), 0.5);
        P.felt(0.44);
        if (detailedArch) {
          P.layer((gg) => {
            gg.beginPath();
            for (let i = 0; i <= 32; i++) {
              const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32;
              (i ? gg.lineTo : gg.moveTo).call(gg, u * P.U, (deckY(u) + railH - 0.10) * P.U);
            }
            for (let i = 32; i >= 0; i--) {
              const u = -hs * 1.04 + (2 * hs * 1.04 * i) / 32;
              gg.lineTo(u * P.U, (deckY(u) + railH + 0.02) * P.U);
            }
            gg.closePath();
            gg.fill();
          }, P2.shade(wood, 0.18), { lip: 0.75, shadow: 0.7 });
          P.layer((gg) => {
            gg.beginPath();
            for (let i = 0; i <= 24; i++) {
              const a = Math.PI - (Math.PI * i) / 24;
              (i ? gg.lineTo : gg.moveTo).call(gg, Math.cos(a) * archW * P.U, Math.sin(a) * archH * P.U);
            }
            for (let i = 24; i >= 0; i--) {
              const a = Math.PI - (Math.PI * i) / 24;
              gg.lineTo(Math.cos(a) * (archW + 0.26) * P.U, Math.sin(a) * (archH + 0.22) * P.U);
            }
            gg.closePath();
            gg.fill();
          }, '#ead6b3', { lip: 0.65, shadow: 0.55 });
        }
        P.innerShade('#5e3818', { alpha: 0.24, blurPx: 8 });
      },
    });
    sideCard.position.set(0, 0, zSign * (hw + 0.038));
    g.add(sideCard);
    for (const postU of [-hs * 0.96, -hs * 0.48, 0, hs * 0.48, hs * 0.96]) {
      const post = makeCard(P2.shape.roundedRect(postW, railH + postW, 0.04), {
        paper, thickness: 0.065, edgeWidth: 0.04, seed: 260, back: 'mirror', folds: ['bottom'],
        paint: (P) => { P.fill(P2.shade(wood, 0.15)); P.felt(0.36); },
      });
      post.position.set(postU, deckY(postU), zSign * (hw + 0.06));
      g.add(post);
    }
  }
  return { group: g, deckY };
}

export function makeOrigamiBoat(H, col = '#fffdf7', sailCol = '#fce8ee', sc = 0.54) {
  const { THREE, paper } = H;
  const g = new THREE.Group();
  const hullPts = [[-0.85 * sc, 0.28 * sc], [-0.52 * sc, 0], [0.52 * sc, 0], [0.85 * sc, 0.28 * sc]];
  for (const zOff of [-0.14 * sc, 0.14 * sc]) {
    const h = makeCard(hullPts, {
      paper, thickness: 0.02, edgeWidth: 0.025, seed: 511, back: 'mirror', folds: ['bottom'],
      paint: (P) => { P.fill(col); P.felt(0.26); },
    });
    h.position.z = zOff;
    h.rotation.x = zOff > 0 ? 0.22 : -0.22;
    g.add(h);
  }
  g.add(makeCard([[-0.38 * sc, 0.12 * sc], [0.38 * sc, 0.12 * sc], [0, 0.68 * sc]], {
    paper, thickness: 0.02, edgeWidth: 0.025, seed: 512, back: 'mirror', folds: ['bottom'],
    paint: (P) => { P.fill(sailCol); P.felt(0.26); },
  }));
  return g;
}

export function makeStarPts(rOut, rIn = rOut * 0.44, spikes = 5) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export function makeTreeGlowCanvas(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  const yCut = Math.floor(h * 0.16);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = d[i], gr = d[i + 1], b = d[i + 2], a = d[i + 3];
      const v = (y > yCut && a > 128 && r > 215 && gr > 175 && b < 158) ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  return c;
}

export function makeTreetopStar(H, {
  rOut = 0.58,
  rIn = 0.26,
  glow = 0.04,
  haloOp = 0.0,
  haloSc = 1.8,
} = {}) {
  const { THREE } = H;
  const g = new THREE.Group();
  const hc = document.createElement('canvas');
  hc.width = hc.height = 128;
  const hg = hc.getContext('2d');
  const gr = hg.createRadialGradient(64, 64, 2, 64, 64, 60);
  gr.addColorStop(0, 'rgba(255,246,190,0.96)');
  gr.addColorStop(0.4, 'rgba(255,212,92,0.54)');
  gr.addColorStop(0.75, 'rgba(255,186,60,0.14)');
  gr.addColorStop(1, 'rgba(255,180,50,0)');
  hg.fillStyle = gr;
  hg.fillRect(0, 0, 128, 128);
  const haloMat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(hc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: haloOp,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(haloSc, haloSc, 1);
  halo.position.z = -0.02;
  const starCard = makeCard(makeStarPts(rOut, rIn), {
    paper: H.paper, seed: 432, thickness: 0.06, edgeWidth: 0.05, edgeColor: '#f7f0e0', ink: '#3d2817',
    back: 'mirror', folds: [], glowColor: '#ffe27a', glow,
    paint: (P) => {
      P.gradient('#ffe985', '#d49422', 0.35);
      P.felt(0.26);
      P.glow((gc) => { gc.beginPath(); gc.arc(0, 0, rOut * 0.92, 0, Math.PI * 2); gc.fill(); });
    },
  });
  g.add(halo, starCard);
  return {
    group: g,
    starCard,
    setState: (glowV, op, sc) => {
      starCard.userData.setGlow?.(glowV);
      haloMat.opacity = op;
      halo.scale.set(sc, sc, 1);
    },
  };
}
