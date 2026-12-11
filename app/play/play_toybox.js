// papercraft_film / play / play_toybox.js
// Phase 2 Free-Camera Diorama Music Box: Single-Finger Pan (X+Z), Pinch/Wheel Zoom, Bounded 3D Orbit (Yaw ±18°, Pitch 8°..24°),
// Gyroscope Parallax, Hold-to-Listen Conch, Hold-to-Climb Balloon, Palm-Breeze Swipe & Raycast Interactive Eggs.
import * as THREE from 'three';
import { smootherstep, getStageSize, viewportToStage, stageToViewport } from './play_world_helpers.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createToyboxController(H, world, audio, ui, haptics, callbacks = {}) {
  let active = false;
  let camX = 0, targetX = 0, velX = 0;
  let camZ = 0.70, targetZ = 0.70;
  let camDist = 26.6, targetDist = 26.6;
  let camYaw = 0, targetYaw = 0;
  let camPitch = 13.0, targetPitch = 13.0;
  let gyroYaw = 0, gyroPitch = 0;

  const pointers = new Map();
  let pinchStartDist = 0, pinchStartCamDist = 26.6, pinchMid = [0, 0];
  let primaryId = null, downPos = [0, 0], lastPos = [0, 0], movedPx = 0, panDrag = false;
  let activeHoldItem = null;
  let lastTriggered = null, triggerCount = 0;
  let lastNotifiedSeason = null;
  let glide = null; // C2 quintic smootherstep bookmark transition with seam zoom-out breath!

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const _proj = new THREE.Vector3();

  const isUiTarget = (el) => el && el.closest && el.closest('button, a, #cover-overlay, #finale-card, #toybox-dock, #pause-overlay, #top-bar');

  const notifySeason = (sid) => {
    ui.setSeason(sid);
    if (sid !== lastNotifiedSeason) {
      lastNotifiedSeason = sid;
      callbacks.onSeasonChange?.(sid);
    }
  };

  const enter = (initialSeason = 'spring') => {
    active = true;
    world.prioritizeSeason?.(initialSeason);
    const x = world.getSeasonCenterX(initialSeason);
    camX = targetX = x; velX = 0;
    camZ = targetZ = 0.70;
    camDist = targetDist = 26.6;
    camYaw = targetYaw = 0;
    camPitch = targetPitch = 13.0;
    pointers.clear(); primaryId = null; activeHoldItem = null; lastNotifiedSeason = null;
    ui.setMode('toybox');
    notifySeason(initialSeason);
  };

  const releaseHold = () => {
    if (activeHoldItem) {
      activeHoldItem.onHoldEnd?.();
      activeHoldItem = null;
    }
  };

  const leave = () => { releaseHold(); active = false; pointers.clear(); primaryId = null; };

  const jumpToSeason = (seasonId) => {
    releaseHold();
    world.prioritizeSeason?.(seasonId);
    const destX = world.getSeasonCenterX(seasonId);
    const span = Math.abs(destX - camX);
    glide = {
      fromX: camX, toX: destX,
      fromZ: camZ, toZ: 0.70,
      fromDist: camDist, toDist: 26.6,
      fromYaw: camYaw, toYaw: 0,
      fromPitch: camPitch, toPitch: 13.0,
      breath: Math.min(3.2, (span / 52) * 2.0),
      t: 0, dur: clamp(0.55 + (span / 156) * 0.32, 0.55, 0.85),
    };
    targetX = destX; targetZ = 0.70; targetDist = 26.6; targetYaw = 0; targetPitch = 13.0; velX = 0;
    notifySeason(seasonId);
    audio.unlock();
    audio.playFlap({ size: 0.52, up: true, gain: 0.28, seed: 300 + seasonId.length });
    haptics?.tap();
  };

  const pickInteractableAt = (stageX, stageY, { onlyHoldable = false } = {}) => {
    const { w, h } = getStageSize();
    ndc.x = (stageX / w) * 2 - 1;
    ndc.y = -(stageY / h) * 2 + 1;
    raycaster.setFromCamera(ndc, H.camera);

    const activeSeason = world.getSeasonAtX(camX);
    let candidates = world.interactables.filter((it) => it.season === activeSeason);
    if (onlyHoldable) candidates = candidates.filter((it) => it.holdable);

    // Prioritize finger-friendly proximity catch for small mid-air targets (hero_leaf) before background trees intercept!
    for (const it of candidates) {
      if (it.kind !== 'hero_leaf' || !it.worldPos || it.hitObjects[0]?.visible === false) continue;
      _proj.set(it.worldPos[0], it.worldPos[1], it.worldPos[2]).project(H.camera);
      if (_proj.z > 1) continue;
      const sx = ((_proj.x + 1) * 0.5) * w;
      const sy = ((1 - _proj.y) * 0.5) * h;
      if (Math.hypot(sx - stageX, sy - stageY) < 56) return it;
    }

    const priorityBuckets = [
      candidates.filter((it) => it.kind === 'hero_leaf'),
      candidates.filter((it) => !['hero_leaf', 'stream', 'whale', 'shallow_sea'].includes(it.kind)),
      candidates.filter((it) => it.kind === 'shallow_sea'),
      candidates.filter((it) => it.kind === 'stream' || it.kind === 'whale'),
    ];
    for (const bucket of priorityBuckets) {
      const objMap = new Map(), objs = [];
      for (const it of bucket) {
        for (const o of it.hitObjects) {
          if (o.visible === false) continue;
          objs.push(o); objMap.set(o, it);
          o.traverse?.((ch) => objMap.set(ch, it));
        }
      }
      if (!objs.length) continue;
      const hits = raycaster.intersectObjects(objs, true);
      if (hits.length) {
        const hitItem = objMap.get(hits[0].object);
        if (hitItem) return hitItem;
      }
    }
    // Mobile finger-radius fallback (54px) for small stars & falling ginkgo leaf
    let best = null, bestDist = 54;
    for (const it of candidates) {
      if (!it.worldPos || ['stream', 'whale', 'shallow_sea'].includes(it.kind)) continue;
      if (it.hitObjects[0]?.visible === false) continue;
      _proj.set(it.worldPos[0], it.worldPos[1], it.worldPos[2]).project(H.camera);
      if (_proj.z > 1) continue;
      const sx = ((_proj.x + 1) * 0.5) * w;
      const sy = ((1 - _proj.y) * 0.5) * h;
      const d = Math.hypot(sx - stageX, sy - stageY);
      if (d < bestDist) { bestDist = d; best = it; }
    }
    return best;
  };

  const dom = H.renderer.domElement;
  dom.addEventListener('contextmenu', (e) => { if (active) e.preventDefault(); });

  dom.addEventListener('wheel', (e) => {
    if (!active) return;
    e.preventDefault();
    targetDist = clamp(targetDist + e.deltaY * 0.018, 17.0, 36.0);
  }, { passive: false });

  dom.addEventListener('pointerdown', (e) => {
    if (!active || isUiTarget(e.target)) return;
    glide = null;
    audio.unlock();
    const pt = viewportToStage(e.clientX, e.clientY);
    pointers.set(e.pointerId, { x: pt.x, y: pt.y });

    if (pointers.size === 2) {
      releaseHold();
      const [a, b] = [...pointers.values()];
      pinchStartDist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      pinchStartCamDist = targetDist;
      pinchMid = [(a.x + b.x) * 0.5, (a.y + b.y) * 0.5];
      primaryId = null;
      return;
    }

    primaryId = e.pointerId;
    downPos = [pt.x, pt.y];
    lastPos = [pt.x, pt.y];
    movedPx = 0; velX = 0;
    panDrag = (e.button === 2 || e.shiftKey);

    if (!panDrag) {
      const holdHit = pickInteractableAt(pt.x, pt.y, { onlyHoldable: true });
      if (holdHit) {
        activeHoldItem = holdHit;
        lastTriggered = holdHit.id; triggerCount++;
        holdHit.onHoldStart?.();
        callbacks.onDiscover?.(holdHit);
      }
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!active) return;
    const pt = viewportToStage(e.clientX, e.clientY);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: pt.x, y: pt.y });

    // Two-finger Pinch-to-Zoom + Smooth Two-Finger Panorama Pan!
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const curD = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ratio = pinchStartDist / curD;
      targetDist = clamp(pinchStartCamDist * ratio, 16.5, 35.5);
      const midX = (a.x + b.x) * 0.5, midY = (a.y + b.y) * 0.5;
      targetX = clamp(targetX - (midX - pinchMid[0]) * 0.068, -6, 162);
      targetZ = clamp(targetZ - (midY - pinchMid[1]) * 0.020, -2.2, 3.2);
      pinchMid = [midX, midY];
      return;
    }

    if (primaryId === null || e.pointerId !== primaryId) return;
    const dx = pt.x - lastPos[0], dy = pt.y - lastPos[1];
    lastPos = [pt.x, pt.y];
    movedPx += Math.hypot(dx, dy);

    if (activeHoldItem) {
      if (movedPx > 32) releaseHold();
      else return;
    }

    if (panDrag) {
      const stepX = -dx * 0.068;
      targetX = clamp(targetX + stepX, -6, 162);
      targetZ = clamp(targetZ - dy * 0.018, -2.2, 3.2);
      velX = stepX * 16;
    } else {
      // Intuitive single-finger / left-drag 3D Diorama Orbit (Yaw ±27.5°, Pitch 7.5°..26°) — effortless on mobile!
      targetYaw = clamp(targetYaw - dx * 0.0046, -0.48, 0.48);
      targetPitch = clamp(targetPitch + dy * 0.085, 7.5, 26.0);
    }
  });

  const finishPointer = (e) => {
    if (!active) return;
    pointers.delete(e.pointerId);
    if (primaryId !== e.pointerId) return;
    primaryId = null;

    if (activeHoldItem) {
      releaseHold();
      return;
    }
    const pt = viewportToStage(e.clientX, e.clientY);
    if (!panDrag && movedPx < 12) {
      const hit = pickInteractableAt(pt.x, pt.y);
      if (hit) {
        lastTriggered = hit.id; triggerCount++;
        hit.onTrigger?.();
        callbacks.onDiscover?.(hit);
      }
    }
    panDrag = false;
  };
  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);

  window.addEventListener('deviceorientation', (e) => {
    if (!active || e.beta == null || e.gamma == null) return;
    gyroYaw = clamp((e.beta / 45) * 0.06, -0.08, 0.08);
    gyroPitch = clamp(((e.gamma + 45) / 45) * 1.4, -2.0, 2.0);
  });

  const update = (dt) => {
    if (!active) return;
    if (glide) {
      glide.t += dt;
      const raw = clamp(glide.t / glide.dur, 0, 1);
      const u = smootherstep(raw);
      camX = glide.fromX + (glide.toX - glide.fromX) * u;
      camZ = glide.fromZ + (glide.toZ - glide.fromZ) * u;
      camDist = glide.fromDist + (glide.toDist - glide.fromDist) * u + Math.sin(raw * Math.PI) * glide.breath;
      camYaw = glide.fromYaw + (glide.toYaw - glide.fromYaw) * u;
      camPitch = glide.fromPitch + (glide.toPitch - glide.fromPitch) * u;
      if (raw >= 1) glide = null;
      ui.setSeason(world.getSeasonAtX(camX));
      return;
    }
    if (primaryId === null && Math.abs(velX) > 0.05) {
      targetX = clamp(targetX + velX * dt, -6, 162);
      velX *= Math.exp(-dt * 4.8);
    }
    const k = 1 - Math.exp(-dt * 11.0);
    camX += (targetX - camX) * k;
    camZ += (targetZ - camZ) * k;
    camDist += (targetDist - camDist) * (1 - Math.exp(-dt * 9.5));
    camYaw += (clamp(targetYaw + gyroYaw, -0.50, 0.50) - camYaw) * (1 - Math.exp(-dt * 9.0));
    camPitch += (clamp(targetPitch + gyroPitch, 7.5, 26.0) - camPitch) * (1 - Math.exp(-dt * 9.0));
    notifySeason(world.getSeasonAtX(camX));
  };

  const getScreenPointOf = (id) => {
    const it = world.interactables.find((x) => x.id === id);
    if (!it || !it.worldPos) return null;
    const { w, h } = getStageSize();
    _proj.set(it.worldPos[0], it.worldPos[1], it.worldPos[2]).project(H.camera);
    const sx = ((_proj.x + 1) * 0.5) * w;
    const sy = ((1 - _proj.y) * 0.5) * h;
    const vp = stageToViewport(sx, sy);
    return { x: Math.round(vp.x), y: Math.round(vp.y) };
  };

  const setView = ({ x, z, dist, yaw, pitchDeg } = {}) => {
    glide = null;
    if (x != null) targetX = clamp(x, -6, 162);
    if (z != null) targetZ = clamp(z, -2.2, 3.2);
    if (dist != null) targetDist = clamp(dist, 16.5, 35.5);
    if (yaw != null) targetYaw = clamp(yaw, -0.48, 0.48);
    if (pitchDeg != null) targetPitch = clamp(pitchDeg, 7.5, 26.0);
  };

  return {
    enter, leave, jumpToSeason, update, setView,
    isActive: () => active,
    getCamState: () => ({ x: camX, z: camZ, dist: camDist, yaw: camYaw, pitchDeg: camPitch }),
    getDebugInfo: () => ({
      active, camX: +camX.toFixed(2), camZ: +camZ.toFixed(2), dist: +camDist.toFixed(2),
      yaw: +camYaw.toFixed(3), pitchDeg: +camPitch.toFixed(2), lastTriggered, triggerCount,
    }),
    getScreenPointOf,
  };
}
