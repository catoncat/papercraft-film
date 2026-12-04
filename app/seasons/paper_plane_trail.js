// papercraft_film / seasons / paper_plane_trail.js
// Nimble Storybook 3D Golden Paper Airplane + Scale-Aware Tapered Origami Wind-Ribbon Trail.
import { make3DPaperPlane } from './seasons_core.js';

export function createHeroPaperPlane(H, {
  scale = 1.0,
  trailPoints = 36,
  ribbonWidth = 0.15,
  ribbonColor = '#fffef9',
  ribbonOpacity = 0.84,
} = {}) {
  const { THREE } = H;
  const plane = make3DPaperPlane(H, {
    scale,
    wingA: '#ffe37e',
    wingB: '#f7ca48',
    keelCol: '#dc9820',
    edgeCol: '#4d2c12',
  });

  const vertCount = trailPoints * 2;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 4);
  const indices = [];
  for (let i = 0; i < trailPoints - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geom.setIndex(indices);

  const baseCol = new THREE.Color(ribbonColor);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: ribbonOpacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbonMesh = new THREE.Mesh(geom, mat);
  ribbonMesh.frustumCulled = false;

  const root = new THREE.Group();
  root.add(plane, ribbonMesh);

  const updateFromCurve = (evalPosAtT, curT, {
    visible = true,
    planeScale = 0.55,
    trailSpanSec = 0.58,
    minT = 0,
    bankBoost = 1.0,
  } = {}) => {
    if (!visible) {
      plane.visible = false;
      ribbonMesh.visible = false;
      return [0, 0, 0];
    }
    plane.visible = true;
    ribbonMesh.visible = true;
    plane.scale.setScalar(planeScale);

    const p0 = evalPosAtT(curT);
    const pAhead = evalPosAtT(curT + 0.035);
    const pBehind = evalPosAtT(Math.max(minT, curT - 0.035));
    const vx = pAhead[0] - p0[0], vy = pAhead[1] - p0[1], vz = pAhead[2] - p0[2];
    const vxPrev = p0[0] - pBehind[0], vzPrev = p0[2] - pBehind[2];
    const yawNow = Math.atan2(vx, vz);
    const yawPrev = Math.atan2(vxPrev, vzPrev);
    let dYaw = yawNow - yawPrev;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;

    plane.position.set(p0[0], p0[1], p0[2]);
    plane.rotation.order = 'YXZ';
    const pitch = -Math.atan2(vy, Math.max(1e-4, Math.hypot(vx, vz)));
    const bank = Math.max(-0.68, Math.min(0.68, -dYaw * 6.0 * bankBoost));
    plane.rotation.set(pitch, yawNow, bank);

    const vLen = Math.hypot(vx, vy, vz) || 1;
    const tailBack = 0.78 * scale * planeScale;
    const sampleTail = (tSample) => {
      const q = evalPosAtT(tSample);
      const q2 = evalPosAtT(tSample + 0.025);
      const dx = q2[0] - q[0], dy = q2[1] - q[1], dz = q2[2] - q[2];
      const dl = Math.hypot(dx, dy, dz) || vLen;
      return [q[0] - (dx / dl) * tailBack, q[1] - (dy / dl) * tailBack + 0.02, q[2] - (dz / dl) * tailBack];
    };

    const tStart = Math.max(minT, curT - trailSpanSec);
    const actualSpan = Math.max(1e-4, curT - tStart);
    const pts = [];
    for (let i = 0; i < trailPoints; i++) {
      const u = i / (trailPoints - 1);
      pts.push(sampleTail(curT - u * actualSpan));
    }

    const effRibW = ribbonWidth * (planeScale / 0.55);
    for (let i = 0; i < trailPoints; i++) {
      const u = i / (trailPoints - 1);
      const cur = pts[i];
      const nxt = pts[Math.min(trailPoints - 1, i + 1)];
      const prv = pts[Math.max(0, i - 1)];
      let tx = prv[0] - nxt[0], ty = prv[1] - nxt[1], tz = prv[2] - nxt[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let sx = -tz * 0.35, sy = 0.92, sz = tx * 0.35;
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx /= sl; sy /= sl; sz /= sl;

      const halfW = (effRibW * 0.5) * Math.pow(1 - u, 0.72) * (actualSpan < 0.08 ? actualSpan / 0.08 : 1);
      const iPos = i * 6;
      positions[iPos]     = cur[0] + sx * halfW;
      positions[iPos + 1] = cur[1] + sy * halfW;
      positions[iPos + 2] = cur[2] + sz * halfW;
      positions[iPos + 3] = cur[0] - sx * halfW;
      positions[iPos + 4] = cur[1] - sy * halfW;
      positions[iPos + 5] = cur[2] - sz * halfW;

      const alpha = Math.pow(1 - u, 1.45) * (u < 0.05 ? u / 0.05 : 1);
      const iCol = i * 8;
      colors[iCol]     = baseCol.r; colors[iCol + 1] = baseCol.g; colors[iCol + 2] = baseCol.b; colors[iCol + 3] = alpha;
      colors[iCol + 4] = baseCol.r; colors[iCol + 5] = baseCol.g; colors[iCol + 6] = baseCol.b; colors[iCol + 7] = alpha;
    }
    geom.attributes.position.needsUpdate = true;
    geom.attributes.color.needsUpdate = true;
    return p0;
  };

  return {
    group: root,
    plane,
    ribbonMesh,
    updateFromCurve,
    hide: () => { plane.visible = false; ribbonMesh.visible = false; },
  };
}
