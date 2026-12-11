// papercraft_film / play / play_flight.js
// Phase 1 Wind-Rider Flight: Flick-to-Launch (ZERO double-plane, ZERO fake parabola),
// Matrix-Exact Tail-Crease Camera-Facing Ribbon Trail, Dynamic Glide Physics, Barrel Roll & Winter Star Finale.
import { make3DPaperPlane } from '../seasons/seasons_core.js';
import { getStageSize, viewportToStage } from './play_world_helpers.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function createExactPlaneRig(H, trailLen = 40) {
  const { THREE } = H;
  // Base scale 1.0 so we dynamically animate `plane.scale` from `0.36` (Brother's fingertips) -> `0.56` (sky flight)!
  const plane = make3DPaperPlane(H, { scale: 1.0, wingA: '#ffe582', wingB: '#f7c948', keelCol: '#dc9820', edgeCol: '#4d2c12' });
  const positions = new Float32Array(trailLen * 2 * 3);
  const colors = new Float32Array(trailLen * 2 * 4);
  const indices = [];
  for (let i = 0; i < trailLen - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geom.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.90, side: THREE.DoubleSide, depthWrite: false });
  const ribbon = new THREE.Mesh(geom, mat);
  ribbon.frustumCulled = false;

  const group = new THREE.Group();
  group.add(plane, ribbon);
  H.scene.add(group);

  const hist = [];
  const _tailLocal = new THREE.Vector3(0, 0.02, -0.88);
  const _tailWorld = new THREE.Vector3();
  const _tVec = new THREE.Vector3(), _toCam = new THREE.Vector3(), _side = new THREE.Vector3();

  const resetTrail = (worldTail) => {
    hist.length = 0;
    for (let i = 0; i < trailLen; i++) hist.push([worldTail.x, worldTail.y, worldTail.z, 0]);
  };

  const computeTailWorld = (pos, pitch, yaw, roll, scale) => {
    plane.position.set(pos[0], pos[1], pos[2]);
    plane.rotation.order = 'YXZ';
    plane.rotation.set(-pitch, yaw, roll);
    plane.scale.setScalar(scale);
    plane.updateMatrixWorld(true);
    return _tailWorld.copy(_tailLocal).applyMatrix4(plane.matrixWorld);
  };

  const updateVisual = (pos, pitch, yaw, roll, scale, rolling, camera) => {
    const tw = computeTailWorld(pos, pitch, yaw, roll, scale);
    if (!hist.length) resetTrail(tw);
    hist.unshift([tw.x, tw.y, tw.z, rolling ? 1 : 0]);
    if (hist.length > trailLen) hist.pop();

    const camPos = camera.position;
    for (let i = 0; i < trailLen; i++) {
      const u = i / (trailLen - 1);
      const cur = hist[Math.min(i, hist.length - 1)];
      const prv = hist[Math.max(0, i - 1)];
      const nxt = hist[Math.min(hist.length - 1, i + 1)];
      _tVec.set(prv[0] - nxt[0], prv[1] - nxt[1], prv[2] - nxt[2]);
      if (_tVec.lengthSq() < 1e-6) _tVec.set(1, 0, 0);
      else _tVec.normalize();

      _toCam.set(camPos.x - cur[0], camPos.y - cur[1], camPos.z - cur[2]).normalize();
      _side.crossVectors(_tVec, _toCam);
      if (_side.lengthSq() < 1e-6) _side.set(0, 1, 0);
      else _side.normalize();

      const isRoll = cur[3] > 0.5;
      const halfW = (isRoll ? 0.145 : 0.082) * (scale / 0.56) * Math.pow(1 - u, 0.72);
      const iPos = i * 6;
      positions[iPos]     = cur[0] + _side.x * halfW;
      positions[iPos + 1] = cur[1] + _side.y * halfW;
      positions[iPos + 2] = cur[2] + _side.z * halfW;
      positions[iPos + 3] = cur[0] - _side.x * halfW;
      positions[iPos + 4] = cur[1] - _side.y * halfW;
      positions[iPos + 5] = cur[2] - _side.z * halfW;

      const alpha = Math.pow(1 - u, 1.40) * (u < 0.04 ? u / 0.04 : 1);
      const r = isRoll ? 1.0 : 1.0, g = isRoll ? 0.87 : 0.99, b = isRoll ? 0.40 : 0.94;
      const iCol = i * 8;
      colors[iCol] = r; colors[iCol + 1] = g; colors[iCol + 2] = b; colors[iCol + 3] = alpha;
      colors[iCol + 4] = r; colors[iCol + 5] = g; colors[iCol + 6] = b; colors[iCol + 7] = alpha;
    }
    geom.attributes.position.needsUpdate = true;
    geom.attributes.color.needsUpdate = true;
    return [tw.x, tw.y, tw.z];
  };

  return { group, plane, ribbon, computeTailWorld, resetTrail, updateVisual, getLastTail: () => hist[0] || [0, 0, 0] };
}

export function createFlightController(H, world, audio, ui, haptics, callbacks = {}) {
  const rig = createExactPlaneRig(H, 40);

  const state = {
    mode: 'cover', // 'cover' | 'aim' | 'flying' | 'finale' | 'toybox'
    pos: [0, 4.5, 0.95],
    vel: [3.2, 0.5, 0],
    pitch: 0.16,
    targetPitch: 0.12,
    planeScale: 0.36,
    rollTimer: 0,
    rollDur: 0.72,
    rollCooldown: 0,
    flightAge: 0,
    collected: 0,
    flickActive: false,
    flickPts: [],
    aimPull: 0,
    steerActive: false,
    steerLastY: 0,
    steerLastX: 0,
    steerMovedPx: 0,
    steerDownAt: 0,
    steerId: null,
    whaleFired: false,
    summerPoseFired: false,
    birdsFired: false,
    finaleAge: 0,
    lastTailPos: [0, 0, 0],
    camOffset: { yaw: 0, pitch: 0, dist: 0 },
  };

  const keys = new Set();
  const activePtrs = new Map();
  let orbitId = null, orbitLast = [0, 0];
  let pinchStart = 0, pinchBaseDist = 0, pinchMid = [0, 0];
  const isUiTarget = (el) => el && el.closest && el.closest('button, a, #cover-overlay, #finale-card, #toybox-dock, #pause-overlay, #top-bar');
  const resetCamOffset = () => { state.camOffset.yaw = 0; state.camOffset.pitch = 0; state.camOffset.dist = 0; };

  const resetState = () => {
    const o = world.getLaunchOrigin();
    Object.assign(state, {
      pos: [o[0], o[1], o[2]], vel: [0, 0, 0], pitch: 0.24, targetPitch: 0.14, planeScale: 0.36,
      rollTimer: 0, rollCooldown: 0, flightAge: 0, collected: 0, finaleAge: 0,
      flickActive: false, flickPts: [], aimPull: 0, whaleFired: false, summerPoseFired: false, birdsFired: false,
    });
    resetCamOffset();
    activePtrs.clear(); orbitId = null;
    rig.group.visible = false; // ZERO double-plane before release!
    ui.setStars(0, world.wishRings.total);
    ui.updateFlickStroke(false);
  };

  const enterAim = () => {
    world.resetFlight();
    resetState();
    state.mode = 'aim';
    ui.setMode('aim');
    ui.setSeason('spring');
  };

  const launchPlane = (speedFactor = 0.78, angleRad = 0.28) => {
    if (state.mode !== 'aim') return;
    const o = world.getLaunchOrigin();
    // Natural paper-airplane glide angle (~9°..24°): never rockets vertically or dives into bridge!
    const ang = clamp(angleRad, 0.15, 0.42);
    const spd = 3.45 + clamp(speedFactor, 0.3, 1.0) * 1.15;
    Object.assign(state, {
      pos: [o[0], o[1], o[2]], vel: [Math.cos(ang) * spd, Math.sin(ang) * spd, 0],
      pitch: ang, targetPitch: ang * 0.78, planeScale: 0.40,
      flightAge: 0, flickActive: false, flickPts: [], aimPull: 0, mode: 'flying',
    });

    // Spawn 3D plane right at Brother's outstretched hand (`bro_throw.png`) with exact tail alignment!
    rig.group.visible = rig.plane.visible = rig.ribbon.visible = true;
    const tw = rig.computeTailWorld(state.pos, state.pitch, Math.PI / 2, 0, state.planeScale);
    rig.resetTrail(tw);
    state.lastTailPos = [tw.x, tw.y, tw.z];

    ui.updateFlickStroke(false);
    ui.setMode('flying');
    callbacks.onLaunch?.();
    audio.unlock();
    audio.playLaunchSnap();
    haptics?.launch();
    world.bursts.spawn(state.pos, { colors: ['#fffdf4', '#ffe588', '#ffd2df'], count: 14, speed: 2.8 });
  };

  const triggerBarrelRoll = () => {
    if (state.mode !== 'flying' || state.rollCooldown > 0) return false;
    state.rollTimer = state.rollDur;
    state.rollCooldown = 0.72;
    state.vel[0] = Math.min(6.0, state.vel[0] + 1.85);
    audio.playBarrelRoll();
    haptics?.roll();
    world.bursts.spawn(state.pos, { colors: ['#fff8d2', '#ffe066', '#ffffff'], count: 18, speed: 3.6 });
    return true;
  };

  const dom = H.renderer.domElement;
  dom.addEventListener('contextmenu', (e) => { if (state.mode === 'flying' || state.mode === 'aim') e.preventDefault(); });
  dom.addEventListener('wheel', (e) => {
    if (state.mode !== 'flying' && state.mode !== 'aim') return;
    e.preventDefault();
    state.camOffset.dist = clamp(state.camOffset.dist + e.deltaY * 0.014, -6.5, 7.5);
  }, { passive: false });

  const onPointerDown = (e) => {
    if (isUiTarget(e.target)) return;
    if (state.mode !== 'aim' && state.mode !== 'flying') return;
    audio.unlock();
    const pt = viewportToStage(e.clientX, e.clientY);
    activePtrs.set(e.pointerId, { x: pt.x, y: pt.y });
    if (activePtrs.size === 2) {
      const [a, b] = [...activePtrs.values()];
      pinchStart = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      pinchBaseDist = state.camOffset.dist;
      pinchMid = [(a.x + b.x) * 0.5, (a.y + b.y) * 0.5];
      state.steerActive = false; state.flickActive = false; state.steerId = null; orbitId = null;
      return;
    }
    if (e.button === 2 || e.shiftKey) {
      orbitId = e.pointerId; orbitLast = [pt.x, pt.y];
      return;
    }
    if (state.mode === 'aim') {
      state.flickActive = true;
      state.steerId = e.pointerId;
      state.flickPts = [[pt.x, pt.y]];
      state.aimPull = 0.35;
      haptics?.tap();
    } else if (state.mode === 'flying') {
      state.steerActive = true;
      state.steerId = e.pointerId;
      state.steerLastX = pt.x;
      state.steerLastY = pt.y;
      state.steerMovedPx = 0;
      state.steerDownAt = performance.now();
    }
  };

  const onPointerMove = (e) => {
    const pt = viewportToStage(e.clientX, e.clientY);
    if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, { x: pt.x, y: pt.y });
    if (activePtrs.size === 2 && (state.mode === 'flying' || state.mode === 'aim')) {
      const [a, b] = [...activePtrs.values()];
      const curD = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      state.camOffset.dist = clamp(pinchBaseDist + (pinchStart / curD - 1) * 14, -6.5, 7.5);
      const midX = (a.x + b.x) * 0.5, midY = (a.y + b.y) * 0.5;
      state.camOffset.yaw = clamp(state.camOffset.yaw - (midX - pinchMid[0]) * 0.0038, -0.32, 0.42);
      state.camOffset.pitch = clamp(state.camOffset.pitch + (midY - pinchMid[1]) * 0.065, -6.0, 12.0);
      pinchMid = [midX, midY];
      return;
    }
    if (orbitId !== null && e.pointerId === orbitId) {
      state.camOffset.yaw = clamp(state.camOffset.yaw - (pt.x - orbitLast[0]) * 0.0042, -0.32, 0.42);
      state.camOffset.pitch = clamp(state.camOffset.pitch + (pt.y - orbitLast[1]) * 0.075, -6.0, 12.0);
      orbitLast = [pt.x, pt.y];
      return;
    }
    if (state.steerId !== null && e.pointerId !== state.steerId) return;
    if (state.mode === 'aim' && state.flickActive) {
      const last = state.flickPts[state.flickPts.length - 1];
      if (!last || Math.hypot(pt.x - last[0], pt.y - last[1]) > 5) {
        state.flickPts.push([pt.x, pt.y]);
        if (state.flickPts.length > 20) state.flickPts.shift();
      }
      const p0 = state.flickPts[0], pN = state.flickPts[state.flickPts.length - 1];
      state.aimPull = clamp(Math.hypot(pN[0] - p0[0], pN[1] - p0[1]) / 120, 0.25, 1.0);
      ui.updateFlickStroke(true, state.flickPts);
    } else if (state.mode === 'flying' && state.steerActive) {
      const dx = pt.x - state.steerLastX, dy = pt.y - state.steerLastY;
      state.steerLastX = pt.x;
      state.steerLastY = pt.y;
      state.steerMovedPx += Math.hypot(dx, dy);
      state.targetPitch = clamp(state.targetPitch - dy * 0.0085, -0.52, 0.54);
    }
  };

  const onPointerUp = (e) => {
    activePtrs.delete(e.pointerId);
    if (orbitId === e.pointerId) { orbitId = null; return; }
    if (state.steerId !== null && e.pointerId !== state.steerId) return;
    const pt = viewportToStage(e.clientX, e.clientY);
    if (state.mode === 'aim' && state.flickActive) {
      const p0 = state.flickPts[0] || [pt.x - 40, pt.y + 20];
      const pN = [pt.x, pt.y];
      const dx = pN[0] - p0[0], dy = p0[1] - pN[1]; // Forward (+X), Upward (+Y)
      const dist = Math.hypot(dx, dy);
      const ang = dist > 16 ? Math.atan2(dy, Math.max(24, Math.abs(dx))) : 0.28;
      launchPlane(clamp(dist / 160, 0.42, 1.0), ang);
    } else if (state.mode === 'flying' && state.steerActive) {
      // Single tap/click anywhere on screen -> instant acceleration boost + 360° barrel roll!
      if (state.steerMovedPx < 14 && (performance.now() - state.steerDownAt) < 280) {
        triggerBarrelRoll();
      }
    }
    state.flickActive = false;
    state.steerActive = false;
    state.steerId = null;
  };

  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  window.addEventListener('keydown', (e) => {
    if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      keys.add(e.code);
      if (e.code === 'Space') {
        if (state.mode === 'aim') { e.preventDefault(); launchPlane(0.80, 0.32); }
        else if (state.mode === 'flying') { e.preventDefault(); triggerBarrelRoll(); }
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  const stepFlight = (dt) => {
    state.flightAge += dt;
    state.rollCooldown = Math.max(0, state.rollCooldown - dt);
    const rolling = state.rollTimer > 0;
    if (rolling) state.rollTimer = Math.max(0, state.rollTimer - dt);

    // Smoothly grow from hand-matched 0.40x to sky-nimble 0.56x right after leaving Brother's hand!
    const growU = clamp(state.flightAge / 0.68, 0, 1);
    state.planeScale = 0.40 + 0.16 * (growU * growU * (3 - 2 * growU));

    if (keys.has('KeyW') || keys.has('ArrowUp')) state.targetPitch = clamp(state.targetPitch + dt * 1.45, -0.52, 0.54);
    if (keys.has('KeyS') || keys.has('ArrowDown')) state.targetPitch = clamp(state.targetPitch - dt * 1.45, -0.52, 0.54);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) state.camOffset.yaw = clamp(state.camOffset.yaw - dt * 0.55, -0.32, 0.42);
    if (keys.has('KeyD') || keys.has('ArrowRight')) state.camOffset.yaw = clamp(state.camOffset.yaw + dt * 0.55, -0.32, 0.42);
    if (!state.steerActive && !keys.size && state.flightAge > 0.55) {
      state.targetPitch += (0.02 - state.targetPitch) * (1 - Math.exp(-dt * 1.35));
    }

    // Zero-frustration warm updraft near ground/water & gentle upper breeze ceiling
    if (state.pos[1] < 2.35) state.targetPitch = Math.max(state.targetPitch, clamp((2.35 - state.pos[1]) * 0.72, 0.14, 0.42));
    else if (state.pos[1] > 8.1) state.targetPitch = Math.min(state.targetPitch, -0.18);

    // Soft magnetic guidance into Winter Christmas Treetop Star
    const starPos = world.getTreeStarWorldPos();
    if (state.pos[0] > 142.5) {
      const dx = starPos[0] - state.pos[0], dy = starPos[1] - state.pos[1], dz = starPos[2] - state.pos[2];
      const mag = clamp((state.pos[0] - 142.5) / 8.0, 0.15, 0.92);
      state.targetPitch = state.targetPitch * (1 - mag) + Math.atan2(dy, Math.max(1.2, dx)) * mag;
      state.pos[2] += dz * Math.min(1, dt * 3.2);
    } else {
      state.pos[2] += (0.90 - state.pos[2]) * Math.min(1, dt * 2.4);
    }

    state.pitch += (state.targetPitch - state.pitch) * (1 - Math.exp(-dt * 7.5));
    const diveEnergy = clamp(-Math.sin(state.pitch) * 1.45, -0.45, 1.40);
    const targetVx = (rolling ? 5.05 : 2.95) + diveEnergy;
    state.vel[0] += (targetVx - state.vel[0]) * (1 - Math.exp(-dt * 2.8));
    state.vel[1] = Math.tan(state.pitch) * state.vel[0];

    state.pos[0] += state.vel[0] * dt;
    state.pos[1] = clamp(state.pos[1] + state.vel[1] * dt, 1.55, 8.85);

    const rollAng = rolling ? ((1 - state.rollTimer / state.rollDur) * Math.PI * 2) : clamp(state.pitch * 0.35, -0.25, 0.25);
    state.lastTailPos = rig.updateVisual(state.pos, state.pitch, Math.PI / 2, rollAng, state.planeScale, rolling, H.camera);

    for (const r of world.wishRings.rings) {
      if (r.collected) continue;
      const d = Math.hypot(r.x - state.pos[0], r.y - state.pos[1]);
      if (d < (rolling ? 2.35 : 1.85)) {
        r.collected = true; r.group.visible = false; state.collected++;
        ui.setStars(state.collected, world.wishRings.total);
        audio.playRingChime(state.collected - 1); haptics?.chime();
        world.bursts.spawn([r.x, r.y, r.z], { colors: ['#fff7bf', '#ffd954', '#ffae34'], count: 20, speed: 3.8 });
      }
    }

    if (!state.birdsFired && state.pos[0] > 0.5 && state.pos[0] < 14 && state.pos[1] < 4.5) {
      state.birdsFired = true; world.spring.triggerWindGust(1, state.pos[0]);
    }
    if (!state.whaleFired && state.pos[0] > 37.5) {
      state.whaleFired = true; world.summer.triggerWhale();
    }
    if (!state.summerPoseFired && state.pos[0] > 55.0) {
      state.summerPoseFired = true; world.summer.setBenchPose('laugh');
    }

    const px = state.pos[0];
    let poemShown = false;
    for (const [sid, x0, x1] of [['spring', 1.5, 22.0], ['summer', 36.0, 68.0], ['autumn', 88.0, 120.0], ['winter', 135.0, 151.0]]) {
      if (px >= x0 && px <= x1) { ui.updateSkyPoem(sid, clamp((px - x0) / (x1 - x0), 0, 1), true); poemShown = true; break; }
    }
    if (!poemShown) ui.updateSkyPoem(null, 0, false);

    const distStar = Math.hypot(state.pos[0] - starPos[0], state.pos[1] - starPos[1]);
    if (distStar < 1.55 || state.pos[0] >= starPos[0] - 0.15) {
      state.mode = 'finale'; state.finaleAge = 0;
      world.winter.igniteChristmasStar(true);
      ui.updateSkyPoem(null, 0, false);
      ui.setMode('finale'); ui.setSeason('winter');
      callbacks.onFinale?.(state.collected, world.wishRings.total);
    }
  };

  const stepFinale = (dt) => {
    state.finaleAge += dt;
    const starPos = world.getTreeStarWorldPos();
    const ang = state.finaleAge * 1.65, rad = 2.6 + Math.min(2.4, state.finaleAge * 0.55);
    state.pos = [starPos[0] + Math.cos(ang) * rad, starPos[1] + 0.8 + Math.sin(ang * 1.4) * 0.55, starPos[2] - 0.6 + Math.sin(ang) * rad * 0.5];
    const yaw = Math.atan2(-Math.sin(ang), Math.cos(ang) * 0.5);
    state.lastTailPos = rig.updateVisual(state.pos, 0.12, yaw, -0.32, 0.52, false, H.camera);
  };

  const update = (dt) => {
    if (state.mode === 'flying') stepFlight(dt);
    else if (state.mode === 'finale') stepFinale(dt);
  };

  const setExternalMode = (mode) => {
    state.mode = mode;
    if (mode === 'cover' || mode === 'toybox') { rig.group.visible = false; ui.updateFlickStroke(false); }
  };

  const debugWarpTo = (x, y = 5.2) => {
    if (state.mode !== 'flying') launchPlane(0.8, 0.25);
    state.pos = [x, y, 0.90]; state.vel = [3.2, 0.0, 0]; state.planeScale = 0.56;
    const tw = rig.computeTailWorld(state.pos, 0.04, Math.PI / 2, 0, 0.56);
    rig.resetTrail(tw);
    state.lastTailPos = rig.updateVisual(state.pos, 0.04, Math.PI / 2, 0, 0.56, false, H.camera);
  };

  resetState();
  return {
    state, enterAim, launchPlane, triggerBarrelRoll, setExternalMode, update, debugWarpTo, resetCamOffset,
    isPlaneMeshVisible: () => rig.group.visible,
    setRigVisibleForPrewarm: (v) => {
      rig.group.visible = !!v;
      rig.plane.visible = !!v;
      rig.ribbon.visible = !!v;
    },
  };
}
