// papercraft_film / play / play_world_sky.js
// Seamless Hand-Painted Cotton-Paper Watercolor Sky Backdrop across all 4 Seasons (eliminates bare horizon/top gap!).
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { smootherstep } from './play_world_helpers.js';

const SKY_SPECS = [
  {
    id: 'spring', x: 0, zenith: '#d8e9d6',
    stops: [[0.00, '#c6dfc8'], [0.34, '#e6efd0'], [0.68, '#f6efca'], [0.92, '#f5ebb8'], [1.00, '#e8e8be']],
    clouds: true, cloudCol: 'rgba(255, 252, 240, 0.56)', stars: false,
  },
  {
    id: 'summer', x: 52, zenith: '#95d0ee',
    stops: [[0.00, '#8ecae9'], [0.35, '#b6e2f5'], [0.72, '#d5eef8'], [0.92, '#d9eff8'], [1.00, '#cae6ee']],
    clouds: true, cloudCol: 'rgba(255, 253, 246, 0.64)', stars: false,
  },
  {
    id: 'autumn', x: 104, zenith: '#e3cc9d',
    stops: [[0.00, '#dec493'], [0.36, '#efdeb4'], [0.70, '#f7ecd0'], [0.92, '#f7efd9'], [1.00, '#efe1bc']],
    clouds: true, cloudCol: 'rgba(255, 249, 232, 0.48)', stars: false,
  },
  {
    id: 'winter', x: 156, zenith: '#080e2b',
    stops: [[0.00, '#070d28'], [0.36, '#0d1740'], [0.72, '#132054'], [0.92, '#101c48'], [1.00, '#121d46']],
    clouds: false, stars: true,
  },
];

function paintSkyTexture(THREE, paperSheet, spec, seed) {
  const W = 512, H = 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const rnd = P2.rng(seed);

  const gr = g.createLinearGradient(0, 0, 0, H);
  for (const [stop, col] of spec.stops) gr.addColorStop(stop, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  // Soft watercolor washes
  for (let i = 0; i < 16; i++) {
    const x = rnd() * W, y = rnd() * H * 0.85, r = 60 + rnd() * 140;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const tint = spec.stars ? 'rgba(34, 54, 128, 0.16)' : 'rgba(255, 250, 232, 0.18)';
    rg.addColorStop(0, tint); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  if (spec.clouds) {
    for (let i = 0; i < 14; i++) {
      const cx = (i / 13) * W + (rnd() - 0.5) * 42;
      const cy = H * (0.38 + rnd() * 0.44);
      const rx = 48 + rnd() * 72, ry = 14 + rnd() * 22;
      const cg = g.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, spec.cloudCol);
      cg.addColorStop(0.65, spec.cloudCol.replace(/[\d.]+\)$/, '0.24)'));
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
      g.fillStyle = cg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }

  if (spec.stars) {
    for (let i = 0; i < 160; i++) {
      const sx = rnd() * W, sy = H * (0.15 + rnd() * 0.76);
      const sr = 0.7 + rnd() * 1.9;
      g.fillStyle = rnd() < 0.72 ? `rgba(255, 238, 174, ${(0.35 + rnd() * 0.60).toFixed(2)})` : `rgba(186, 214, 255, ${(0.30 + rnd() * 0.50).toFixed(2)})`;
      g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    }
  }

  // Multiply subtle cotton-paper fiber grain onto sky so it feels cut from the same picture book!
  if (paperSheet) {
    g.save();
    g.globalAlpha = spec.stars ? 0.22 : 0.48;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = g.createPattern(paperSheet, 'repeat');
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWatercolorSkyDome(H) {
  const { THREE } = H;
  const group = new THREE.Group();
  group.name = 'play_watercolor_sky';
  H.scene.add(group);

  // Place backdrop at `z = -54.5`, frustum-calibrated (`y = -4..+40`) so zenith washes, clouds & stars frame right above the hills!
  const geo = new THREE.PlaneGeometry(260, 44);
  const layers = SKY_SPECS.map((spec, idx) => {
    const tex = paintSkyTexture(THREE, H.paper?.sheet, spec, 9901 + idx * 71);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: idx === 0 ? 1 : 0,
      depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 18, -54.5 - idx * 0.08);
    mesh.renderOrder = -20 + idx;
    group.add(mesh);
    return { spec, mesh, mat };
  });

  const _colBg = new THREE.Color(), _colA = new THREE.Color(), _colB = new THREE.Color();

  const update = (camX) => {
    group.position.x = camX;
    const cx = Math.max(0, Math.min(156, camX));
    for (const l of layers) l.mat.opacity = 0;

    for (let i = 0; i < layers.length - 1; i++) {
      const a = layers[i], b = layers[i + 1];
      if (cx >= a.spec.x && cx <= b.spec.x) {
        const seam = (a.spec.x + b.spec.x) * 0.5;
        const k = smootherstep((cx - (seam - 13)) / 26);
        a.mat.opacity = 1 - k;
        b.mat.opacity = k;
        a.mesh.visible = a.mat.opacity > 0.01;
        b.mesh.visible = b.mat.opacity > 0.01;
        for (let j = 0; j < layers.length; j++) {
          if (j !== i && j !== i + 1) layers[j].mesh.visible = false;
        }
        _colBg.lerpColors(_colA.set(a.spec.zenith), _colB.set(b.spec.zenith), k);
        H.scene.background.copy(_colBg);
        document.body.style.background = '#' + _colBg.getHexString();
        return;
      }
    }
  };

  update(0);
  return { group, update };
}
