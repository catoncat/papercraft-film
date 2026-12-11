// papercraft_film / play / play_app.js
// Main Orchestrator: Pop-Up Fold Opening, Flick-to-Launch Flight, Free Safe 3D Toybox Camera, iPhone Haptics & Keepsake Postcard.
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { createHarness } from '../harness.js';
import * as core from '../seasons/seasons_core.js';
import { createPlayHaptics } from './play_haptics.js';
import { createPlayAudio } from './play_audio.js';
import { createPlayUI } from './play_ui.js';
import { buildPlayWorld } from './play_world.js';
import { smootherstep, syncStageLayout, isStageRotated, getStageSize } from './play_world_helpers.js';
import { createFlightController } from './play_flight.js';
import { createToyboxController } from './play_toybox.js';
import { createPlayHints } from './play_hints.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const FLIGHT_CAM_PRESETS = [
  { id: '3d',      name: '立体视角', azim: -0.22, pitch: 2.0,  dist: -1.4, leadX: 3.8 },
  { id: 'chase',   name: '贴身追飞', azim: -0.34, pitch: -2.0, dist: -4.2, leadX: 4.5 },
  { id: 'diorama', name: '立体俯瞰', azim: 0.16,  pitch: 8.5,  dist: 2.6,  leadX: 2.8 },
];

syncStageLayout();
const stageCanvasHost = document.getElementById('stage-canvas') || document.body;
const isMobilePerf = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && Math.min(window.innerWidth, window.innerHeight) <= 600;

const H = createHarness({
  container: stageCanvasHost,
  maxDpr: 2,
  printScale: isMobilePerf ? 1.0 : null,
  prewarmLamps: true,
  stock: '#fff8e8',
  ground: '#dfe4bc',
  bounds: core.PANORAMA_BOUNDS,
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  view: { pitch: 15.5, dist: 28.5, fov: 27, target: [0.5, 3.8, 0.7] },
  light: {
    key: '#ffe7b8', ki: 3.35, keyDir: [-0.72, 0.86, 0.68],
    fill: '#f8ebd4', fi: 1.02, sky: '#fff9e6', skyG: '#b2ad84', si: 0.52,
    leak: '#926328', softness: 0.26, maxPenumbra: 1.4, shadowExtent: 58, distance: 110,
    ...(isMobilePerf ? { mapSize: 2048, blockerSamples: 4, filterSamples: 6 } : {}),
  },
  lens: {
    focusBand: 0.66, ramp: 0.32, maxBlur: isMobilePerf ? 0 : 6.6, aoTint: '#5e3e16', shadowTint: '#3b260f',
    haze: '#f5ebb8', hazeStart: 38, hazeEnd: 108, hazeAmount: 0.22, greenDesat: 0.08, exposure: 0.89, contrast: 1.13,
    ...(isMobilePerf ? { samples: 2, taps: 0, skipDof: true, ao: 0, edgeLine: 0, sharpen: 0.22, chroma: 0, grain: 0 } : {}),
  },
});

const haptics = createPlayHaptics();
const audio = createPlayAudio();
let flight = null, toybox = null, world = null, hints = null, paused = true, worldReady = false;
let flightCamIdx = 0, flightGyroYaw = 0, flightGyroPitch = 0;
let hasFlownOnce = false, shownExploreWhisper = false, shownFlightInvite = false, winterVisitTimer = null;

window.addEventListener('deviceorientation', (e) => {
  if (e.beta == null || e.gamma == null) return;
  flightGyroYaw = clamp((e.beta / 45) * 0.06, -0.08, 0.08);
  flightGyroPitch = clamp(((e.gamma + 45) / 45) * 1.4, -2.0, 2.0);
});

const camPosState = { x: -0.45, y: 3.75, z: 0.70, dist: 27.4, pitchDeg: 14.5, azim: 0.08 };

const SEASON_LABELS = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
const exportPostcard = () => {
  const sid = flight?.state.mode === 'finale' ? 'winter' : world.getSeasonAtX(camPosState.x);
  const lbl = SEASON_LABELS[sid] || '冬';
  window.__papercraft?.post?.render(window.__papercraft?.time ?? 0);
  const url = ui.renderPostcardDataUrl(H.renderer.domElement, sid);
  const a = document.createElement('a');
  a.href = url;
  a.download = `四季星愿_${lbl}_明信片.png`;
  a.click();
  ui.flashSavedPostcard(lbl);
  haptics.tap();
  return url;
};

const setPausedState = (next) => {
  paused = !!next;
  ui.setPaused(paused);
};

const cycleCamView = () => {
  flightCamIdx = (flightCamIdx + 1) % FLIGHT_CAM_PRESETS.length;
  flight?.resetCamOffset?.();
  haptics.tap();
  ui.showToast(`3D 视角 · ${FLIGHT_CAM_PRESETS[flightCamIdx].name}`);
  return FLIGHT_CAM_PRESETS[flightCamIdx].id;
};

const ui = createPlayUI({
  onStartFlight: () => { audio.unlock(); haptics.tap(); setPausedState(false); toybox?.leave(); flight?.enterAim(); },
  onReplayFlight: () => { audio.unlock(); haptics.tap(); setPausedState(false); toybox?.leave(); flight?.enterAim(); },
  onPauseFlight: () => { haptics.tap(); setPausedState(true); },
  onResumeFlight: () => { haptics.tap(); setPausedState(false); },
  onTogglePause: () => { haptics.tap(); setPausedState(!paused); },
  onEnterToybox: () => {
    audio.unlock(); haptics.tap(); setPausedState(false);
    const curSeason = flight?.state.mode === 'finale' ? 'winter' : world.getSeasonAtX(camPosState.x);
    clearTimeout(winterVisitTimer);
    flight?.setExternalMode('toybox');
    toybox?.enter(curSeason);
    if (!shownExploreWhisper) {
      shownExploreWhisper = true;
      ui.setWhisper('轻触画中微动的小景 · 拖动转 3D 视角', { autoHideMs: 3800 });
    }
  },
  onSelectSeason: (seasonId) => toybox?.jumpToSeason(seasonId),
  onToggleMute: () => { haptics.tap(); return audio.toggleMute(); },
  onCycleCamView: cycleCamView,
  onBarrelRoll: () => { if (!paused) flight?.triggerBarrelRoll(); },
  onSavePostcard: exportPostcard,
});

ui.setLoadProgress(0.06, '正在折开春幕立体画卷');
world = await buildPlayWorld(H, {
  audio, haptics, isMobilePerf,
  getFlightMode: () => flight?.state.mode || 'cover',
  onProgress: (ratio, label) => ui.setLoadProgress(ratio, label),
});
const maybeInviteFlight = () => {
  if (hasFlownOnce || shownFlightInvite || flight?.state.mode !== 'toybox') return;
  shownFlightInvite = true;
  ui.showFlightInvite(9500);
};

hints = createPlayHints(H, world.interactables);
flight = createFlightController(H, world, audio, ui, haptics, {
  onLaunch: () => {
    hasFlownOnce = true;
    clearTimeout(winterVisitTimer);
    const tip = ui.isTouch()
      ? '上下轻滑控高 · 轻点桶滚 · 右上可换 3D 视角'
      : '拖动/W·S 控高 · 单击/空格桶滚 · 滚轮/右键/V 换视角';
    ui.setWhisper(tip, { autoHideMs: 3800 });
  },
});
toybox = createToyboxController(H, world, audio, ui, haptics, {
  onSeasonChange: (sid) => {
    if (sid === 'winter' && !hasFlownOnce && !shownFlightInvite) {
      clearTimeout(winterVisitTimer);
      winterVisitTimer = setTimeout(maybeInviteFlight, 2200);
    }
  },
  onDiscover: (hit) => {
    const msg = hints.markDiscovered(hit);
    if (msg) ui.showToast(msg);
    if (hints.getDiscoveredCount() >= 3) maybeInviteFlight();
  },
});

H.onStep((t, dt) => {
  if (paused) return;
  flight.update(dt);
  toybox.update(dt);

  const mode = flight.state.mode;
  const preset = FLIGHT_CAM_PRESETS[flightCamIdx];
  const off = flight.state.camOffset;
  let wantX = 0.35, wantY = 3.75, wantZ = 0.70, wantDist = 27.6, wantPitch = 14.2, wantAzim = 0.08;

  if (mode === 'cover') {
    wantX = -0.45 + Math.sin(t * 0.35) * 0.85;
    wantY = 3.65; wantDist = 27.2; wantPitch = 14.8; wantAzim = Math.sin(t * 0.28) * 0.10;
  } else if (mode === 'aim') {
    wantX = 0.25; wantY = 4.02;
    wantDist = clamp(26.6 - flight.state.aimPull * 2.2 + off.dist, 17.5, 35.0);
    wantPitch = clamp(14.2 + off.pitch + flightGyroPitch, 7.5, 26.0);
    wantAzim = clamp(0.14 + off.yaw + flightGyroYaw, -0.44, 0.44);
  } else if (mode === 'flying') {
    const px = flight.state.pos[0];
    const diveZoom = clamp(-Math.sin(flight.state.pitch) * 2.2, -1.4, 2.0);
    // C2 quintic pull-back breath when gliding across seasonal seams (`x = 26, 78, 130`)!
    let seamBreath = 0;
    for (const sx of [26, 78, 130]) {
      const d = Math.abs(px - sx);
      if (d < 12) seamBreath = Math.max(seamBreath, smootherstep(1 - d / 12) * 2.5);
    }
    const rollSweep = flight.state.rollTimer > 0 ? Math.sin(flight.state.rollTimer * 8) * 0.07 : 0;
    wantX = clamp(px + preset.leadX, 0, 155.5);
    wantY = clamp(3.35 + (flight.state.pos[1] - 4.0) * 0.34, 3.0, 5.2);
    wantDist = clamp(26.2 + preset.dist - diveZoom + seamBreath + (flight.state.rollTimer > 0 ? 1.6 : 0) + off.dist, 17.0, 35.0);
    wantPitch = clamp(12.2 + preset.pitch + clamp(flight.state.pitch * 3.8, -2.2, 2.8) + off.pitch + flightGyroPitch, 7.5, 26.0);
    wantAzim = clamp(preset.azim + Math.sin(px * 0.055) * 0.04 + rollSweep + off.yaw + flightGyroYaw, -0.45, 0.45);
    ui.setSeason(world.getSeasonAtX(px));
  } else if (mode === 'finale') {
    wantX = 155.6; wantY = 3.55; wantDist = 25.6; wantPitch = 13.2; wantAzim = Math.sin(t * 0.42) * 0.16 + flightGyroYaw * 0.5;
  } else if (mode === 'toybox') {
    const tb = toybox.getCamState();
    const cf = world.summer.getConchFocus();
    const conchZoom = cf.active ? cf.weight * 4.8 : 0;
    const conchShift = cf.active ? cf.weight * cf.offsetX : 0;
    wantX = tb.x + conchShift;
    wantY = 3.55 - conchZoom * 0.14;
    wantZ = tb.z;
    wantDist = clamp(tb.dist - conchZoom, 16.5, 36.0);
    wantPitch = tb.pitchDeg;
    wantAzim = tb.yaw;
  }

  const k = 1 - Math.exp(-dt * (mode === 'toybox' ? 12.0 : mode === 'flying' ? 5.8 : 4.2));
  camPosState.x += (wantX - camPosState.x) * k;
  camPosState.y += (wantY - camPosState.y) * k;
  camPosState.z += (wantZ - camPosState.z) * k;
  camPosState.dist += (wantDist - camPosState.dist) * k;
  camPosState.pitchDeg += (wantPitch - camPosState.pitchDeg) * k;
  camPosState.azim += (wantAzim - camPosState.azim) * k;

  world.update(t, dt, camPosState.x, {
    mode,
    planePos: flight.state.pos,
    aimPull: flight.state.aimPull,
    flightAge: flight.state.flightAge,
  });
  hints?.update(t, world.getSeasonAtX(camPosState.x), mode === 'toybox');
});

let lastShadowX = NaN, lastShadowZ = NaN;
H.setCameraController((t, dt, ctx) => {
  const isWideMobile = (ctx.frame.w / Math.max(1, ctx.frame.h)) > 1.95;
  const distScale = isWideMobile ? 0.94 : 1.0;
  const tgt = [camPosState.x, camPosState.y, camPosState.z];
  const pos = polarCameraPos({
    target: tgt,
    azim: camPosState.azim,
    pitchDeg: camPosState.pitchDeg,
    dist: camPosState.dist * distScale,
    time: t,
    drift: flight.state.mode === 'flying' ? 0.04 : 0.08,
  });
  ctx.target.set(...tgt);
  ctx.camera.position.set(...pos);
  ctx.camera.lookAt(ctx.target);
  ctx.camera.updateMatrixWorld();
  ctx.setFocus(tgt[0], tgt[1], tgt[2]);
  ctx.post.o.focusBand = 0.68;
  ctx.post.o.maxBlur = isMobilePerf ? 0 : 6.0;
  if (!Number.isFinite(lastShadowX) || Math.hypot(tgt[0] - lastShadowX, tgt[2] - lastShadowZ) > 0.15) {
    lastShadowX = tgt[0]; lastShadowZ = tgt[2];
    ctx.fitShadow(ctx.lights, ctx.target);
  }
});

H.start();
const glCanvas = H.renderer.domElement;
if (glCanvas.parentElement !== stageCanvasHost) stageCanvasHost.appendChild(glCanvas);
const handleStageResize = () => { syncStageLayout(); H.resize?.(); };
window.addEventListener('resize', handleStageResize);
window.visualViewport?.addEventListener('resize', handleStageResize);
window.addEventListener('orientationchange', () => setTimeout(handleStageResize, 60));

const glLostBanner = document.getElementById('webgl-lost-overlay');
glCanvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  paused = true;
  glLostBanner?.classList.add('visible');
}, false);
glCanvas.addEventListener('webglcontextrestored', () => {
  glLostBanner?.classList.remove('visible');
  paused = false;
  handleStageResize();
}, false);
document.getElementById('btn-gl-reload')?.addEventListener('click', () => location.reload());

await world.prewarmGpu({
  flight,
  onProgress: (ratio, label) => ui.setLoadProgress(ratio, label),
});
paused = false;
worldReady = true;
world.playOpeningFold();
ui.setMode('cover');
ui.setSeason('spring');
ui.setLoadProgress(1);
ui.hideLoading();
setTimeout(() => audio.preloadBgm?.(), 120);

window.__playDebug = {
  get ready() { return worldReady && !!window.__papercraft?.ready; },
  get ringXs() { return world.wishRings.rings.map((r) => +r.x.toFixed(2)); },
  get mode() { return flight.state.mode; },
  get paused() { return paused; },
  get season() { return world.getSeasonAtX(camPosState.x); },
  get camX() { return +camPosState.x.toFixed(2); },
  get camState() { return { x: +camPosState.x.toFixed(2), z: +camPosState.z.toFixed(2), dist: +camPosState.dist.toFixed(2), yaw: +camPosState.azim.toFixed(3), pitchDeg: +camPosState.pitchDeg.toFixed(2) }; },
  get planePos() { return flight.state.pos.map((v) => +v.toFixed(2)); },
  get tailPos() { return flight.state.lastTailPos.map((v) => +v.toFixed(2)); },
  get planeVisible() { return flight.isPlaneMeshVisible(); },
  get collected() { return flight.state.collected; },
  get totalRings() { return world.wishRings.total; },
  get rolling() { return flight.state.rollTimer > 0; },
  get whaleActive() { return world.summer.isWhaleActive(); },
  get summerPose() { return world.summer.getBenchPose(); },
  get springGusts() { return world.spring.getGustCount(); },
  get balloonLift() { return world.autumn.getBalloonLift(); },
  get leafCaught() { return world.autumn.getHeroLeafCaught(); },
  get starIgnited() { return world.winter.isStarIgnited(); },
  get constellationCount() { return world.winter.getConstellationCount(); },
  get autoNotesPlayed() { return world.winter.getAutoNotesPlayed(); },
  get hasAstrolabe() { return world.autumn.hasAstrolabe; },
  get hasBalloon() { return world.autumn.hasBalloon; },
  get poemText() { return ui.getActivePoemText(); },
  get isPortrait() { return false; },
  get isRotated() { return isStageRotated(); },
  get stageSize() { return getStageSize(); },
  get perfTier() { return isMobilePerf ? 'mobile-smooth' : 'desktop-full'; },
  get camPreset() { return FLIGHT_CAM_PRESETS[flightCamIdx].id; },
  cycleCamView,
  get loadedSeasons() { return world.getLoadedSeasons(); },
  get toybox() { return toybox.getDebugInfo(); },
  warpFlight: (x, y = 5.2) => { world.prioritizeSeason(world.getSeasonAtX(x)); flight.debugWarpTo(x, y); camPosState.x = clamp(x + 3.0, 0, 155.5); },
  setToyboxView: (v) => toybox.setView(v),
  getEggScreenPoint: (id) => toybox.getScreenPointOf(id),
  renderPostcardUrl: (seasonId) => {
    const sid = seasonId || (flight?.state.mode === 'finale' ? 'winter' : world.getSeasonAtX(camPosState.x));
    window.__papercraft?.post?.render(window.__papercraft?.time ?? 0);
    return ui.renderPostcardDataUrl(H.renderer.domElement, sid);
  },
};
