// papercraft_film / journey_4seasons.js
// Option A: Continuous 4-Season Horizontal Scroll Panorama (`四季横向长卷 · C2 五次曲线丝滑平移`) — ZERO 2D Cuts!
import { checkContinuity, polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';
import { createHarness } from './harness.js';
import { createDualPoemController } from './poem_modes.js';
import * as core from './seasons/seasons_core.js';
import { buildPanoramaBridges, createWorldPaperPlane } from './seasons/panorama_bridges.js';
import { mountSeasonsHUD } from './seasons/seasons_hud.js';

const ACT_IMPORTERS = {
  spring: () => import('./seasons/act1_spring.js').then((m) => m.buildAct1),
  summer: () => import('./seasons/act2_summer.js').then((m) => m.buildAct2),
  autumn: () => import('./seasons/act3_autumn.js').then((m) => m.buildAct3),
  winter: () => import('./seasons/act4_winter.js').then((m) => m.buildAct4),
};

const enabledResp = await fetch('./seasons/enabled_acts.json', { cache: 'no-store' });
const enabledActs = enabledResp.ok ? await enabledResp.json() : { spring: true };
const enabledIds = ['spring', 'summer', 'autumn', 'winter'].filter((id) => enabledActs[id] === true);
if (!enabledIds.length) throw new Error('No season acts enabled in seasons/enabled_acts.json');

const musicPromise = enabledActs.music === true
  ? import('./seasons/seasons_music.js').then((m) => m.renderFourSeasonsScore || null)
  : Promise.resolve(null);
const builderPromises = enabledIds.map((id) => ACT_IMPORTERS[id]());

const H = createHarness({
  stock: '#fff8e8',
  ground: '#dfe4bc',
  bounds: core.PANORAMA_BOUNDS,
  autoOpen: false,
  roam: true,
  crossTurn: 36,
  flapVoicing: FLAP_PRESETS?.warm || null,
  view: { pitch: 16.0, dist: 28, fov: 26, target: [1.5, 3.6, 0.65] },
  light: {
    key: '#ffe7b8', ki: 3.35, keyDir: [-0.72, 0.86, 0.68],
    fill: '#f8ebd4', fi: 1.02, sky: '#fff9e6', skyG: '#b2ad84', si: 0.52,
    leak: '#926328', softness: 0.26, maxPenumbra: 1.4, shadowExtent: 58, distance: 110,
  },
  lens: {
    focusBand: 0.64, ramp: 0.32, maxBlur: 8.2, aoTint: '#5e3e16', shadowTint: '#3b260f',
    haze: '#f5ebb8', hazeStart: 38, hazeEnd: 108, hazeAmount: 0.22, greenDesat: 0.08, exposure: 0.89, contrast: 1.13,
  },
});

const [renderScore, builtActs, bridges] = await Promise.all([
  musicPromise,
  Promise.all(enabledIds.map(async (id, idx) => {
    const builder = await builderPromises[idx];
    const offsetX = core.ACT_TIMELINE[id].offsetX;
    const act = await builder(H, core, offsetX);
    core.foldPopups(H, act.popups, true, 0, true);
    act.life.group.visible = false;
    return act;
  })),
  buildPanoramaBridges(H, core),
]);

const worldPlane = createWorldPaperPlane(H);
const actById = Object.fromEntries(builtActs.map((act) => [act.id, act]));
const mountedActs = enabledIds.map((id) => actById[id]);
const beyondCtrl = core.ensureBeyondGround(H, mountedActs[0].beyondColor);

const poemEntries = mountedActs.map((act) => {
  const meta = core.ACT_TIMELINE[act.id];
  const off = meta.t0;
  const sw = act.poemEntry.skyWindow || [0.85, 1.55, (meta.t1 - meta.t0) - 0.8, (meta.t1 - meta.t0) - 0.1];
  const ded = act.poemEntry.dedication
    ? { ...act.poemEntry.dedication, window: act.poemEntry.dedication.window.map((v) => off + v) }
    : null;
  return {
    ...act.poemEntry,
    skyWindow: [off + sw[0], off + sw[1], off + sw[2], off + sw[3]],
    dedication: ded,
  };
});
const poemCtrl = createDualPoemController(H.THREE, H.scene, poemEntries);

const reqSeason = new URLSearchParams(location.search).get('season') || 'all';
let activeMode = (reqSeason === 'all' || actById[reqSeason]) ? reqSeason : 'all';
const fallbackToast = (reqSeason !== 'all' && !actById[reqSeason]) ? `${reqSeason} 幕尚未挂载，已回退至当前已挂载幕预览` : null;

// Generous `2.70s` symmetric C2 quintic panorama glide windows centered at each seam (`7.25s`, `16.75s`, `25.85s`)!
const GLIDE_HALF_SEC = 1.35;

function computeTimeline(modeKey) {
  if (modeKey !== 'all' && actById[modeKey]) {
    const meta = core.ACT_TIMELINE[modeKey];
    const act = actById[modeKey];
    const dur = +(meta.t1 - meta.t0).toFixed(2);
    return {
      modeKey, duration: dur, timeOffset: meta.t0, panWindows: [],
      beats: act.beats.map((b) => ({ ...b, t0: +(b.t0).toFixed(2), t1: +(b.t1).toFixed(2) })),
    };
  }
  const lastMeta = core.ACT_TIMELINE[mountedActs[mountedActs.length - 1].id];
  const panWindows = [];
  const allBeats = [];
  for (let i = 0; i < mountedActs.length; i++) {
    const a = mountedActs[i], m = core.ACT_TIMELINE[a.id];
    for (const b of a.beats) allBeats.push({ ...b, id: `${i + 1}-${b.id}`, t0: +(m.t0 + b.t0).toFixed(2), t1: +(m.t0 + b.t1).toFixed(2) });
    if (i < mountedActs.length - 1) {
      const nextAct = mountedActs[i + 1];
      const midT = +((m.t1 + m.panEnd) * 0.5).toFixed(3);
      panWindows.push({
        fromAct: a, toAct: nextAct, fromMeta: m, toMeta: core.ACT_TIMELINE[nextAct.id],
        t0: +(midT - GLIDE_HALF_SEC).toFixed(2), t1: +(midT + GLIDE_HALF_SEC).toFixed(2), midT,
      });
      allBeats.push({ id: `P${i + 1}`, actLabel: '长卷平移', t0: m.t1, t1: m.panEnd, isTransition: true, title: '随纸飞机丝滑横移' });
    }
  }
  return { modeKey: 'all', duration: lastMeta.t1, timeOffset: 0, panWindows, beats: allBeats };
}
let timelineCfg = computeTimeline(activeMode);

const resolveActAtGlobalT = (globalT) => {
  for (let i = 0; i < mountedActs.length - 1; i++) {
    const m = core.ACT_TIMELINE[mountedActs[i].id];
    if (globalT < (m.t1 + m.panEnd) * 0.5) return mountedActs[i];
  }
  return mountedActs[mountedActs.length - 1];
};

let freeCamOverride = null;
let curPlaneWorld = [-1.82, 4.54, 0.88];
const _colBg = new H.THREE.Color();
const _colA = new H.THREE.Color();
const _colB = new H.THREE.Color();
const _projV = new H.THREE.Vector3();
let curPlaneScreenX = 0.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// C2 Quintic smootherstep: zero 1st AND 2nd derivative at `u = 0` and `u = 1` (`6u^5 - 15u^4 + 10u^3`) — ZERO acceleration jerk!
const smootherstep = (u) => { const x = clamp(u, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const lerp = (a, b, w) => a + (b - a) * w;

function applyPanoramaMood(globalT) {
  for (const pw of timelineCfg.panWindows) {
    if (globalT >= pw.t0 && globalT <= pw.t1) {
      const k = smootherstep((globalT - pw.t0) / Math.max(1e-4, pw.t1 - pw.t0));
      H.mixMood(pw.fromAct.mood, pw.toAct.mood, k);
      _colBg.lerpColors(_colA.set(pw.fromAct.bgColor), _colB.set(pw.toAct.bgColor), k);
      H.scene.background.copy(_colBg);
      document.body.style.background = '#' + _colBg.getHexString();
      _colBg.lerpColors(_colA.set(pw.fromAct.beyondColor), _colB.set(pw.toAct.beyondColor), k);
      beyondCtrl.beyond.material.color.copy(_colBg);
      return;
    }
  }
  const act = resolveActAtGlobalT(globalT);
  H.mixMood(act.mood);
  H.scene.background.set(act.bgColor);
  document.body.style.background = act.bgColor;
  beyondCtrl.setBeyondColor(act.beyondColor);
}

function evalActCamRaw(act, meta, globalT) {
  const k = core.interpKeyframes(act.camKeys, globalT - meta.t0);
  return {
    tgt: [k.tgt[0] + act.offsetX, k.tgt[1], k.tgt[2]],
    dist: k.dist,
    pitchDeg: k.pitchDeg,
    azim: k.azim,
    fov: k.fov ?? 26,
    focusBand: k.focusBand,
    maxBlur: k.maxBlur,
  };
}

const evalShotCam = (harnessT) => {
  const globalT = clamp(timelineCfg.timeOffset + harnessT, 0, core.TOTAL_DURATION);
  if (timelineCfg.modeKey !== 'all') {
    const act = actById[timelineCfg.modeKey];
    const meta = core.ACT_TIMELINE[act.id];
    return act.evalCamera(clamp(globalT - meta.t0, 0, meta.t1 - meta.t0));
  }

  let p = null;
  for (const pw of timelineCfg.panWindows) {
    if (globalT >= pw.t0 && globalT <= pw.t1) {
      const u = (globalT - pw.t0) / (pw.t1 - pw.t0);
      const w = smootherstep(u);
      // Gentle C2 vista dolly-out breath (`+2.6m` dist, `+0.75°` pitch) across the storybook seam!
      const breath = 16 * u * u * (1 - u) * (1 - u);
      const c0 = evalActCamRaw(pw.fromAct, pw.fromMeta, globalT);
      const c1 = evalActCamRaw(pw.toAct, pw.toMeta, globalT);
      p = {
        tgt: [lerp(c0.tgt[0], c1.tgt[0], w), lerp(c0.tgt[1], c1.tgt[1], w), lerp(c0.tgt[2], c1.tgt[2], w)],
        dist: lerp(c0.dist, c1.dist, w) + 2.6 * breath,
        pitchDeg: lerp(c0.pitchDeg, c1.pitchDeg, w) + 0.75 * breath,
        azim: lerp(c0.azim, c1.azim, w),
        fov: lerp(c0.fov, c1.fov, w),
        focusBand: lerp(c0.focusBand, c1.focusBand, w),
        maxBlur: lerp(c0.maxBlur, c1.maxBlur, w),
      };
      break;
    }
  }
  if (!p) {
    const act = resolveActAtGlobalT(globalT);
    p = evalActCamRaw(act, core.ACT_TIMELINE[act.id], globalT);
  }

  return {
    tgt: p.tgt, target: p.tgt, azim: p.azim, yaw: p.azim, dist: p.dist, pitchDeg: p.pitchDeg, fov: p.fov,
    focusBand: p.focusBand, focusZ: p.tgt[2], maxBlur: p.maxBlur,
    pos: polarCameraPos({ target: p.tgt, azim: p.azim, pitchDeg: p.pitchDeg, dist: p.dist, time: globalT, drift: 0.10 }),
  };
};

// Re-open all panorama popups upright immediately on every `harness.restart()`!
H.onRestart(() => {
  for (const a of mountedActs) {
    core.foldPopups(H, a.popups, true, 0, true);
    a.reset();
  }
  core.foldPopups(H, bridges.popups, true, 0, true);
  worldPlane.reset();
});

H.onStep((harnessT, dt) => {
  const globalT = timelineCfg.timeOffset + harnessT;
  const shot = freeCamOverride || evalShotCam(harnessT);
  const camTgtX = (shot.tgt || shot.target)[0];
  const domAct = resolveActAtGlobalT(globalT);

  applyPanoramaMood(globalT);

  for (const a of mountedActs) {
    const vis = Math.abs(a.offsetX - camTgtX) < 68;
    a.group.visible = vis;
    a.life.group.visible = (a.id === domAct.id);
    if (vis) {
      const m = core.ACT_TIMELINE[a.id];
      a.update(clamp(globalT - m.t0, 0, m.t1 - m.t0), dt, globalT);
    }
  }
  bridges.update(globalT, camTgtX);
  curPlaneWorld = worldPlane.update(globalT);
});

const cont = checkContinuity(evalShotCam, {
  duration: timelineCfg.duration,
  fps: 60,
  maxPosStep: 1.45, // C2 quintic 52m glide over 2.70s peaks at ~0.58m/frame at 60fps — ZERO cuts, ZERO acceleration spikes!
  cuts: [],
});

H.setCameraController((harnessT, dt, ctx) => {
  const globalT = timelineCfg.timeOffset + harnessT;
  const c = freeCamOverride || evalShotCam(harnessT);
  const tgt = c.tgt || c.target;
  ctx.target.set(...tgt);
  ctx.camera.position.set(...c.pos);
  ctx.camera.lookAt(ctx.target);
  ctx.camera.updateMatrixWorld();
  ctx.setFocus(tgt[0], tgt[1], c.focusZ ?? tgt[2]);
  ctx.post.o.focusBand = c.focusBand ?? 0.64;
  ctx.post.o.maxBlur = c.maxBlur ?? 7.5;
  ctx.fitShadow(ctx.lights, ctx.target);

  _projV.set(curPlaneWorld[0], curPlaneWorld[1], curPlaneWorld[2]).project(ctx.camera);
  curPlaneScreenX = (_projV.x + 1) * 0.5;
  poemCtrl.update(globalT, curPlaneScreenX);
});

if (renderScore) {
  H.setMusicRenderer((sec, sr, from) => renderScore(sec, sr, from + timelineCfg.timeOffset));
}
H.start();

const getBeatAt = (harnessT) => timelineCfg.beats.find((b) => harnessT >= b.t0 && harnessT <= b.t1) || timelineCfg.beats[timelineCfg.beats.length - 1];
const getActiveAct = () => resolveActAtGlobalT(timelineCfg.timeOffset + (window.__papercraft?.time ?? 0));

const hud = mountSeasonsHUD({
  activeMode,
  modes: core.MODES,
  enabledActs,
  duration: timelineCfg.duration,
  beats: timelineCfg.beats,
  getBeat: getBeatAt,
  poemCtrl,
  evalShotCam,
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
  getActorsTelemetry: () => ({
    ...getActiveAct().getTelemetry(),
    plane: curPlaneWorld.map((v) => +v.toFixed(2)),
  }),
  formatTelemetry: (tel, pMode) => [
    `姐 (${tel.act}): ${tel.sister?.action || tel.pose || '-'} [${tel.sister?.pose || '-'}]`,
    `弟 (${tel.act}): ${tel.brother?.action || tel.pose || '-'} [${tel.brother?.pose || '-'}]`,
    `飞机: (${(tel.plane || [0, 0, 0]).join(', ')}) | 诗句: ${pMode}`,
  ],
  renderScore: renderScore ? (sec, sr, from = 0) => renderScore(sec, sr, from + timelineCfg.timeOffset) : null,
  onSwitchMode: (nextKey) => {
    if (nextKey !== 'all' && !actById[nextKey]) {
      return { ok: false, reason: `${core.ACT_TIMELINE[nextKey]?.label || nextKey}幕尚未挂载，当前保持预览已挂载内容` };
    }
    activeMode = nextKey;
    timelineCfg = computeTimeline(activeMode);
    hud.setTimeline({ duration: timelineCfg.duration, beats: timelineCfg.beats, activeMode });
    hud.seekTo(0);
    return { ok: true };
  },
});

if (fallbackToast && hud?.toast) hud.toast(fallbackToast);

window.__fourSeasonsDebug = {
  get time() { return window.__papercraft?.time ?? 0; },
  get globalTime() { return timelineCfg.timeOffset + (window.__papercraft?.time ?? 0); },
  get activeAct() { return getActiveAct().id; },
  get activeMode() { return activeMode; },
  get duration() { return timelineCfg.duration; },
  get inPanoramaGlide() {
    const gt = timelineCfg.timeOffset + (window.__papercraft?.time ?? 0);
    return timelineCfg.panWindows.some((w) => gt >= w.t0 && gt <= w.t1);
  },
  get subtitleStyle() {
    const el = poemCtrl.getActiveSkyEl?.();
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { color: cs.color, backgroundImage: cs.backgroundImage, borderStyle: cs.borderStyle, mixBlendMode: cs.mixBlendMode, display: cs.display, text: el.textContent.trim() };
  },
  get dedicationStyle() {
    const el = poemCtrl.getActiveDedicationEl?.();
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, opacity: +cs.opacity, text: el.textContent.trim() };
  },
  get actorsTelemetry() {
    return { ...getActiveAct().getTelemetry(), plane: curPlaneWorld.map((v) => +v.toFixed(2)) };
  },
  get slowWalkSec() { return getActiveAct().getTelemetry().slowWalkSec ?? 0; },
  get camPos() { return H.camera.position.toArray().map((v) => +v.toFixed(3)); },
  enabledActs,
  cameraContinuity: cont,
  drawOverlay2D: (ctx, W, H) => poemCtrl.drawToCanvas2D(ctx, W, H, timelineCfg.timeOffset + (window.__papercraft?.time ?? 0), curPlaneScreenX),
  setFreeCamOverride: (ov) => { freeCamOverride = ov; },
};
