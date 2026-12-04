// papercraft_film / runners.js
// V9 Dual-Gait Stop-Motion Paper-Theater Puppet (`createPuppetActor`):
// Strictly separates RUNNING (`gaitMode: 'hop_run'`) from SLOW WALKING (`gaitMode: 'waddle_walk'`) & IDLE (`'idle'`):
//   1. `hop_run` (Running > 2.8 m/s): Cheerful parabolic airborne bound (`hopY > 0` in flight, `dw/dt === 0` during
//      grounded dwell, integer hops landing dead-flat at segment end).
//   2. `waddle_walk` (Slow Stroll <= 2.2 m/s): STRICT `hopY === 0.000` on EVERY frame (ZERO vertical jumping!).
//      Uses tabletop paper-puppet step-and-settle cadence (gentle step push in open-walk pose -> brief grounded
//      foot-plant micro-pause in passing pose) + subtle alternating left/right paper standee rock (`±1.4°` tiltZ, `±2.0°` yaw).
//   3. `idle` (Standing / Waiting / Throwing): `hopY === 0.000`, `dw/dt === 0.000`, calm breathing micro-sway.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { imageCard } from 'papercraft/lib/paperkit-3d.js';

export const loadImage = async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
const easeCruise = (u, r = 0.14) => {
  const x = clamp(u, 0, 1);
  const v = 1 / (1 - r);
  if (x < r) return 0.5 * v * (x * x) / r;
  if (x > 1 - r) { const d = 1 - x; return 1 - 0.5 * v * (d * d) / r; }
  return v * (x - 0.5 * r);
};

let sharedShadowTex = null;
function getContactShadowTexture(THREE) {
  if (sharedShadowTex) return sharedShadowTex;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  gr.addColorStop(0.0, 'rgba(54, 32, 14, 0.42)');
  gr.addColorStop(0.55, 'rgba(54, 32, 14, 0.20)');
  gr.addColorStop(1.0, 'rgba(54, 32, 14, 0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(cv);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return sharedShadowTex;
}

export function createPuppetActor(H, {
  ppu,
  poses,
  routePts = [],
  schedule = [],
  shadowW = 1.35,
  shadowD = 0.62,
  seed = 101,
}) {
  const THREE = H.THREE;
  const root = new THREE.Group();
  const hopGroup = new THREE.Group();
  root.add(hopGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(THREE),
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(shadowW, shadowD), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, 0.025, 0.02);
  root.add(shadowMesh);

  const cardMeshes = {};
  let pIdx = 0;
  let refHeight = 4.2;
  for (const [key, spec] of Object.entries(poses)) {
    const img = spec.img;
    const wPx = img.naturalWidth || img.width;
    const hPx = img.naturalHeight || img.height;
    const cardH = hPx / ppu;
    if (pIdx === 0) refHeight = cardH;
    const spineX = spec.spineX ?? (wPx * 0.5);
    const xOffset = (wPx * 0.5 - spineX) / ppu;

    const mesh = imageCard(img, {
      height: cardH,
      paper: H.paper,
      thickness: 0.075,
      rim: 0,
      contact: 0.14,
      tooth: 0.34,
      back: 'kraft',
      maxPx: 1200,
      seed: seed + pIdx++,
    });
    mesh.position.set(xOffset, 0, 0);
    mesh.visible = pIdx === 1;
    hopGroup.add(mesh);
    cardMeshes[key] = mesh;
  }

  const path = P2.pathLine(routePts);
  const cumLen = [0];
  for (let i = 1; i < path.pts.length; i++) {
    const [x0, z0] = path.pts[i - 1], [x1, z1] = path.pts[i];
    cumLen.push(cumLen[i - 1] + Math.hypot(x1 - x0, z1 - z0));
  }
  const totalPathLen = cumLen[cumLen.length - 1] || 1;

  const rawPointAt = (w) => {
    const wc = clamp(w, 0, totalPathLen);
    let lo = 0, hi = cumLen.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cumLen[mid] <= wc) lo = mid; else hi = mid - 1;
    }
    const segL = Math.max(1e-5, cumLen[lo + 1] - cumLen[lo]);
    const f = (wc - cumLen[lo]) / segL;
    const a = path.pts[lo], b = path.pts[lo + 1];
    const x = a[0] + (b[0] - a[0]) * f;
    const z = a[1] + (b[1] - a[1]) * f;
    const surf = H.walk.surface(x, z);
    const y = surf && surf.y < 10 ? surf.y : 0;
    return [x, y, z];
  };

  const sampleAtArc = (w) => {
    const [x, y, z] = rawPointAt(w);
    const [x1, y1, z1] = rawPointAt(w - 0.15);
    const [x2, y2, z2] = rawPointAt(w + 0.15);
    const horiz = Math.hypot(x2 - x1, z2 - z1) || 1e-4;
    const yaw = Math.atan2(-(z2 - z1), x2 - x1);
    const slopeRad = clamp(Math.atan2(y2 - y1, horiz), -0.40, 0.40);
    return { x, y, z, yaw, slopeRad };
  };

  // Precompute integer-quantized step marks per moving segment
  const stepSegs = schedule.map((seg) => {
    const w0 = seg.s0 * totalPathLen;
    const w1 = seg.s1 * totalPathLen;
    const dist = Math.abs(w1 - w0);
    if (dist < 1e-4 || seg.gaitMode === 'idle') {
      return { ...seg, gaitMode: 'idle', moving: false, w0, w1, nSteps: 0, marks: [w0] };
    }
    const nomStep = seg.stepLen ?? 0.90;
    const nSteps = Math.max(1, Math.round(dist / nomStep));
    const marks = [];
    for (let k = 0; k <= nSteps; k++) marks.push(w0 + (w1 - w0) * (k / nSteps));
    return { ...seg, moving: true, w0, w1, nSteps, marks };
  });

  const firstKey = Object.keys(poses)[0];
  const p0 = sampleAtArc(stepSegs[0]?.w0 ?? 0);
  const popup = H.popup(null, null, {
    node: root, height: refHeight, x: p0.x, z: p0.z, yaw: p0.yaw, sway: 0,
  });

  let state = {
    x: p0.x, y: p0.y, z: p0.z, hopY: 0, w: stepSegs[0]?.w0 ?? 0, speed: 0,
    actionName: '', gaitMode: 'idle', handsInPocket: false,
    curPose: firstKey, curUpper: firstKey, stepKey: '', grounded: true, stanceFootX: p0.x,
  };

  const setPose = (name) => {
    const resolved = cardMeshes[name] ? name : (cardMeshes.pass ? 'pass' : firstKey);
    for (const [k, m] of Object.entries(cardMeshes)) m.visible = (k === resolved);
    state.curPose = resolved;
    state.curUpper = resolved;
  };

  const evaluateAt = (t) => {
    let active = stepSegs[0];
    let uSeg = 0;
    for (const seg of stepSegs) {
      if (t >= seg.t1) {
        active = seg;
        uSeg = 1;
      } else if (t >= seg.t0) {
        active = seg;
        uSeg = clamp((t - seg.t0) / Math.max(1e-4, seg.t1 - seg.t0), 0, 1);
        break;
      }
    }

    // 1. IDLE / COMPLETED SEGMENT: 100% grounded & stationary
    if (!active.moving || uSeg >= 1 - 1e-6) {
      const wFixed = uSeg >= 1 - 1e-6 ? active.w1 : active.w0;
      const idlePose = active.idlePose || active.dwellPose || firstKey;
      const breathTilt = Math.sin(t * 2.1 + seed) * 0.007;
      return {
        w: wFixed, hopY: 0, tiltZ: breathTilt, yawWaddle: 0, scaleX: 1, scaleY: 1,
        pose: idlePose, grounded: true, gaitMode: 'idle',
        stepGlobalKey: `${active.t0}_done`, speed: 0, active,
      };
    }

    const avgSpd = Math.abs(active.w1 - active.w0) / Math.max(0.1, active.t1 - active.t0);

    // 2. SLOW WALK (`gaitMode === 'waddle_walk'`): STRICT `hopY === 0` (ZERO vertical jumping!)
    //    Tabletop standee step-and-settle pulse + subtle alternating left/right weight rock (`±1.3°` Z, `±2.0°` Y)
    if (active.gaitMode === 'waddle_walk') {
      const p = easeCruise(uSeg, 0.14) * active.nSteps;
      const k = Math.min(active.nSteps - 1, Math.floor(p));
      const u = p - k; // 0..1 within walk step `k`
      const sideSign = (k % 2 === 0) ? 1 : -1;
      const pushFrac = active.pushFrac ?? 0.76; // 76% smooth forward step push, 24% grounded foot-close settle

      if (u <= pushFrac) {
        const v = u / pushFrac;
        const wStep = active.marks[k] + (active.marks[k + 1] - active.marks[k]) * sm(v);
        const rockEnv = Math.sin(Math.PI * v);
        const showOpen = v > 0.14 && v < 0.86;
        return {
          w: wStep,
          hopY: 0, // STRICTLY ZERO VERTICAL HOP DURING WALK!
          tiltZ: sideSign * 0.022 * rockEnv,
          yawWaddle: sideSign * 0.036 * rockEnv,
          scaleX: 1,
          scaleY: 1,
          pose: showOpen ? (active.stepPose || active.dwellPose || firstKey) : (active.dwellPose || firstKey),
          grounded: true,
          gaitMode: 'waddle_walk',
          stepGlobalKey: `${active.t0}_w_${k}`,
          speed: avgSpd,
          active,
        };
      }

      // Brief foot-close settle at `marks[k + 1]` (`dw/dt === 0`, feet brought together in `dwellPose`)
      return {
        w: active.marks[k + 1],
        hopY: 0, // STRICTLY ZERO VERTICAL HOP!
        tiltZ: 0,
        yawWaddle: 0,
        scaleX: 1,
        scaleY: 1,
        pose: active.dwellPose || firstKey,
        grounded: true,
        gaitMode: 'waddle_walk',
        stepGlobalKey: `${active.t0}_w_${k}_settle`,
        speed: 0,
        active,
      };
    }

    // 3. RUNNING (`gaitMode === 'hop_run'`): Parabolic airborne hop-bound (`hopY > 0` in air, `dw/dt === 0` on ground!)
    const p = easeCruise(uSeg, 0.12) * active.nSteps;
    const k = Math.min(active.nSteps - 1, Math.floor(p));
    const u = p - k;
    const dwellFrac = active.dwellFrac ?? 0.25;
    const hopHeight = active.hopHeight ?? 0.38;

    if (u <= dwellFrac) {
      const d = u / Math.max(1e-4, dwellFrac);
      const cushion = Math.sin(Math.PI * d);
      return {
        w: active.marks[k],
        hopY: 0,
        tiltZ: -0.026 * cushion,
        yawWaddle: 0,
        scaleX: 1 + 0.012 * cushion,
        scaleY: 1 - 0.016 * cushion,
        pose: active.dwellPose || active.airPose || firstKey,
        grounded: true,
        gaitMode: 'hop_run',
        stepGlobalKey: `${active.t0}_r_${k}`,
        speed: 0,
        active,
      };
    }

    const v = (u - dwellFrac) / (1 - dwellFrac);
    const wAir = active.marks[k] + (active.marks[k + 1] - active.marks[k]) * sm(v);
    const hopY = hopHeight * 4 * v * (1 - v);
    const tiltZ = -0.038 * Math.sin(Math.PI * 2 * v) * 0.55 - 0.018 * Math.sin(Math.PI * v);
    const stridePose = (k % 2 === 1 && active.airPoseAlt) ? active.airPoseAlt : (active.airPose || active.dwellPose || firstKey);
    const midPose = active.midPose || stridePose;
    const poseNow = (v < 0.08 || v > 0.92)
      ? (active.dwellPose || stridePose)
      : (v < 0.28 || v > 0.76)
        ? midPose
        : stridePose;

    return {
      w: wAir,
      hopY,
      tiltZ,
      yawWaddle: 0,
      scaleX: 1 - 0.010 * (4 * v * (1 - v)),
      scaleY: 1 + 0.014 * (4 * v * (1 - v)),
      pose: poseNow,
      grounded: false,
      gaitMode: 'hop_run',
      stepGlobalKey: `${active.t0}_r_${k}`,
      speed: avgSpd,
      active,
    };
  };

  const applyAt = (t, dt) => {
    const ev = evaluateAt(t);
    const pt = sampleAtArc(ev.w);
    const baseYaw = ev.active?.yawOverride != null ? ev.active.yawOverride : pt.yaw;

    popup.group.position.set(pt.x, pt.y, pt.z);
    popup.group.rotation.y = baseYaw + ev.yawWaddle;

    hopGroup.position.set(0, ev.hopY, 0);
    hopGroup.rotation.z = ev.tiltZ;
    hopGroup.scale.set(ev.scaleX, ev.scaleY, 1);

    shadowMesh.rotation.z = pt.slopeRad;
    const liftNorm = clamp(ev.hopY / 0.45, 0, 1);
    const shScale = 1 - 0.26 * liftNorm;
    shadowMesh.scale.set(shScale, shScale, 1);
    shadowMat.opacity = 0.92 * (1 - 0.38 * liftNorm);

    setPose(ev.pose);

    if (dt > 0 && ev.active.moving && state.stepKey !== ev.stepGlobalKey && !ev.stepGlobalKey.endsWith('_settle')) {
      H.recordStep({
        surface: pt.y > 0.16 ? 'wood' : 'grass',
        foot: state.stepToggle ? 1 : 0,
        pan: clamp(pt.x / 20, -0.7, 0.7),
      });
      state.stepToggle = !state.stepToggle;
    }

    state.x = pt.x; state.y = pt.y; state.z = pt.z;
    state.hopY = ev.hopY;
    state.w = ev.w;
    state.speed = ev.speed;
    state.grounded = ev.grounded;
    state.gaitMode = ev.gaitMode;
    state.handsInPocket = Boolean(ev.active?.handsInPocket);
    state.stepKey = ev.stepGlobalKey;
    state.actionName = ev.active?.actionName || '';
    state.stanceFootX = pt.x;
    return state;
  };

  const reset = () => {
    state.stepKey = '';
    state.stepToggle = false;
    applyAt(0, 0);
  };

  reset();

  return {
    popup,
    root,
    reset,
    update: (t, dt) => applyAt(t, dt),
    getState: () => state,
  };
}
