// papercraft_film / play / play_world.js
// Unified 4-Season Panorama Coordinator: Opening Pop-Up Fold, Hand-Cut Paper Wish Rings, Sky Wind Streams & Burst Pool.
import * as core from '../seasons/seasons_core.js';
import { createPaperWishRingTemplates, smootherstep } from './play_world_helpers.js';
import { createWatercolorSkyDome } from './play_world_sky.js';
import { buildPlaySpring } from './play_act_spring.js';
import { buildPlaySummer } from './play_act_summer.js';
import { buildPlayAutumn } from './play_act_autumn.js';
import { buildPlayWinter } from './play_act_winter.js';

const SEASON_STOPS = [
  { id: 'spring', x: 0,   mood: core.SEASON_MOODS.spring, bg: '#dfe4bc', beyond: '#dfe4bc' },
  { id: 'summer', x: 52,  mood: core.SEASON_MOODS.summer, bg: '#dff3fa', beyond: '#cce8ee' },
  { id: 'autumn', x: 104, mood: core.SEASON_MOODS.autumn, bg: '#f7efd9', beyond: '#efe2be' },
  { id: 'winter', x: 156, mood: core.SEASON_MOODS.winter, bg: '#121d46', beyond: '#121d46' },
];

const RING_LAYOUT = [
  [ 8.5, 5.2, 0.9], [16.5, 6.3, 0.9], [24.5, 4.4, 0.9], [33.5, 5.8, 0.9],
  [44.0, 5.0, 0.9], [53.0, 6.4, 0.9], [63.0, 4.3, 0.9], [73.0, 5.9, 0.9],
  [84.0, 5.2, 0.9], [95.0, 6.5, 0.9], [110.0, 5.8, 0.9], [118.5, 6.1, 0.9],
  [128.0, 5.4, 0.9], [139.5, 6.1, 0.6],
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function createBurstPool(H, capacity = 104) {
  const { THREE } = H;
  const group = new THREE.Group(); group.name = 'play_burst_pool'; H.scene.add(group);
  const geo = new THREE.CircleGeometry(0.16, 6);
  const items = Array.from({ length: capacity }, () => {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffe888', side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; group.add(mesh);
    return { mesh, mat, active: false, age: 0, life: 1, vx: 0, vy: 0, vz: 0, rotV: 0 };
  });
  let cursor = 0;

  const spawn = (origin, { colors = ['#ffe885', '#fff8d4', '#ffbe48'], count = 18, speed = 3.2 } = {}) => {
    for (let i = 0; i < count; i++) {
      const it = items[cursor]; cursor = (cursor + 1) % capacity;
      it.active = true; it.age = 0; it.life = 0.75 + Math.random() * 0.65;
      const th = Math.random() * Math.PI * 2, el = (Math.random() - 0.15) * Math.PI * 0.7;
      const spd = speed * (0.45 + Math.random() * 0.85);
      it.vx = Math.cos(th) * Math.cos(el) * spd; it.vy = Math.sin(el) * spd + 1.4; it.vz = Math.sin(th) * Math.cos(el) * spd * 0.55;
      it.rotV = (Math.random() - 0.5) * 9.0;
      it.mat.color.set(colors[i % colors.length]); it.mat.opacity = 1.0;
      it.mesh.position.set(origin[0], origin[1], origin[2]); it.mesh.scale.setScalar(0.75 + Math.random() * 0.65); it.mesh.visible = true;
    }
  };

  const update = (dt) => {
    for (const it of items) {
      if (!it.active) continue;
      it.age += dt;
      if (it.age >= it.life) { it.active = false; it.mesh.visible = false; continue; }
      const u = it.age / it.life;
      it.vy -= 3.8 * dt;
      it.mesh.position.x += it.vx * dt; it.mesh.position.y += it.vy * dt; it.mesh.position.z += it.vz * dt;
      it.mesh.rotation.z += it.rotV * dt; it.mesh.rotation.x += it.rotV * 0.6 * dt;
      it.mat.opacity = 1 - u * u;
    }
  };
  return { spawn, update };
}

function createPaperWishRings(H) {
  const { THREE } = H;
  const group = new THREE.Group(); group.name = 'play_wish_rings'; H.scene.add(group);
  const { wreathTemplate, starTemplate } = createPaperWishRingTemplates(H);

  const rings = RING_LAYOUT.map(([x, y, z], idx) => {
    const g = new THREE.Group();
    const wreath = wreathTemplate.clone();
    wreath.rotation.y = Math.PI * 0.22; // Open 3/4 craft angle so hand-cut paper wreath reads clearly from every angle!
    const star = starTemplate.clone();
    g.add(wreath, star);
    g.position.set(x, y, z);
    group.add(g);
    return { id: idx, group: g, wreath, star, baseX: x, baseY: y, baseZ: z, x, y, z, collected: false };
  });

  const reset = () => {
    for (const r of rings) {
      r.collected = false; r.x = r.baseX; r.y = r.baseY; r.z = r.baseZ;
      r.group.position.set(r.baseX, r.baseY, r.baseZ); r.group.scale.setScalar(1); r.group.visible = true;
    }
  };

  const update = (t, dt, camX, visibleMode) => {
    group.visible = visibleMode;
    if (!visibleMode) return;
    for (const r of rings) {
      if (r.collected) continue;
      const inRange = Math.abs(r.baseX - camX) < 42;
      r.group.visible = inRange;
      if (!inRange) continue;
      r.x = r.baseX;
      r.y = r.baseY + Math.sin(t * 2.1 + r.id * 0.9) * 0.22;
      r.group.position.set(r.x, r.y, r.z);
      r.wreath.rotation.z = t * 0.75 + r.id;
      r.star.rotation.y = t * 2.2 + r.id;
    }
  };
  return { group, rings, total: rings.length, reset, update };
}

// Delicate translucent hand-painted wind-stream wisps gliding across the flight lanes
function createSkyWindStreams(H) {
  const { THREE } = H;
  const group = new THREE.Group(); group.name = 'play_wind_streams'; H.scene.add(group);
  const wisps = Array.from({ length: 14 }, (_, i) => {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      pts.push(new THREE.Vector3(u * 4.5, Math.sin(u * Math.PI * 2) * 0.22, 0));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: '#fffdf2', transparent: true, opacity: 0.34 });
    const line = new THREE.Line(geo, mat);
    group.add(line);
    return { line, mat, baseX: i * 11.2 + 4, y: 3.4 + (i % 4) * 1.15, z: -1.5 + (i % 3) * 1.4, ph: i * 1.3 };
  });
  const update = (t, camX, active) => {
    group.visible = active;
    if (!active) return;
    for (const w of wisps) {
      const cyc = ((t * 0.55 + w.ph) % 3.2) / 3.2;
      const wx = w.baseX + cyc * 9.0 - 4.5;
      w.line.visible = Math.abs(wx - camX) < 28;
      if (!w.line.visible) continue;
      w.line.position.set(wx, w.y + Math.sin(t * 1.4 + w.ph) * 0.25, w.z);
      w.mat.opacity = Math.sin(cyc * Math.PI) * 0.38;
    }
  };
  return { update };
}

const PREFETCH_URLS = [
  './assets/poses/sis_quiet_stand.webp', './assets/poses/sis_watch.webp',
  './assets/poses/sis_wave.webp', './assets/poses/sis_quiet_wait.webp',
  './assets/poses/bro_cool_aim.webp', './assets/poses/bro_cool_flick.webp',
  './assets/poses/bro_throw.webp', './assets/poses/bro_cool_pass.webp',
  './assets/props/spring_tulip_tree.webp', './assets/props/spring_magnolia_tree.webp',
  './assets/props/spring_cloud_sailboat.webp',
  './assets/poses/summer_bench_1_idle.webp', './assets/poses/summer_bench_2_listen.webp',
  './assets/poses/summer_bench_3_share.webp', './assets/poses/summer_bench_4_laugh.webp',
  './assets/props/summer_jellyfish_tree.webp', './assets/props/summer_coral.webp',
  './assets/props/summer_conch.webp', './assets/props/summer_crescent_moon.webp',
  './assets/props/summer_flying_fish.webp', './assets/props/summer_starfish.webp',
  './assets/props/summer_whale.webp',
  './assets/poses/autumn_1_watch.webp', './assets/poses/autumn_2_catch.webp',
  './assets/poses/autumn_3_share.webp', './assets/poses/autumn_4_keep.webp',
  './assets/props/autumn_ginkgo_tree.webp', './assets/props/autumn_rose_tree.webp',
  './assets/props/autumn_ginkgo_leaf.webp', './assets/props/autumn_hot_air_balloon.webp',
  './assets/poses/winter_1_arrive.webp', './assets/poses/winter_2_light_tree.webp',
  './assets/poses/winter_3_wonder.webp', './assets/poses/winter_4_finale.webp',
  './assets/props/winter_christmas_tree.webp', './assets/props/winter_gold_gear.webp',
  './assets/props/winter_curtain_left.webp', './assets/props/winter_curtain_right.webp',
];

export async function buildPlayWorld(H, { audio, haptics, onProgress, isMobilePerf = false, getFlightMode } = {}) {
  // Start fetching all 4-season WebP assets in Spring->Winter order immediately so network I/O overlaps with CPU stage build!
  for (const url of PREFETCH_URLS) core.loadImage(url).catch(() => {});
  const bursts = createBurstPool(H, 104);
  const beyondCtrl = core.ensureBeyondGround(H, '#dfe4bc');
  const skyDome = createWatercolorSkyDome(H);

  // Pre-register Winter's 3 point lights BEFORE H.start() so NUM_POINT_LIGHTS is fixed from Frame 0 (zero Autumn->Winter shader recompile!)
  const W_OFF = core.ACT_STRIDE_X * 3;
  const winterLamps = {
    treeLampLow: H.lamp(-3.45 + W_OFF + 0.3, 2.2, -0.35 + 1.35, 0.20, 9.5) - 1,
    heroLamp: H.lamp(1.85 + W_OFF - 0.3, 3.1, 0.95 + 1.95, 0.56, 12.0) - 1,
    starLampIdx: H.lamp(-3.45 + W_OFF, 6.347, -0.35 + 0.95, 0.25, 19.0) - 1,
  };
  const ctx = { onBurst: bursts.spawn, audio, haptics, winterLamps };

  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

  // Keep mobile ground sharp (ppu 16 vs 17–21 desktop) so stream & paper grain never look muddy.
  const worldCore = isMobilePerf ? {
    ...core,
    createSeasonGround: (HH, opts, drawFn) => core.createSeasonGround(HH, { ...opts, ppu: Math.min(opts?.ppu || 17, 16) }, drawFn),
  } : core;

  // Collect every texture created across all 4 seasons so prewarmGpu() uploads them BEFORE hiding loading!
  const warmedTex = new WeakSet();
  const texWarmQueue = [];
  const enqueueWarmTextures = (root) => {
    if (!root) return;
    root.traverse((obj) => {
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) {
          const t = m?.[k];
          if (t && t.isTexture && !warmedTex.has(t)) {
            warmedTex.add(t);
            texWarmQueue.push(t);
          }
        }
      }
    });
  };

  // Build ALL 4 seasons behind the loading curtain (yielding a frame between seasons so progress stays fluid),
  // eliminating every opening / cross-season main-thread build stall during gameplay!
  const makeTrackedCore = (p0, p1, label, estImgs) => {
    let done = 0;
    onProgress?.(p0, label);
    return {
      ...worldCore,
      loadImage: (url, retries) => core.loadImage(url, retries).then((im) => {
        done++;
        onProgress?.(p0 + clamp(done / Math.max(1, estImgs), 0, 1) * (p1 - p0), label);
        return im;
      }),
    };
  };

  const spring = await buildPlaySpring(H, makeTrackedCore(0.08, 0.28, '正在折开春幕立体画卷', 11), ctx);
  await nextFrame();
  const summer = await buildPlaySummer(H, makeTrackedCore(0.28, 0.46, '正在铺展夏日海湾画卷', 9), ctx);
  await nextFrame();
  const autumn = await buildPlayAutumn(H, makeTrackedCore(0.46, 0.62, '正在折起秋日银杏谷', 8), ctx);
  await nextFrame();
  const winter = await buildPlayWinter(H, makeTrackedCore(0.62, 0.76, '正在点亮冬夜圣诞星光', 6), ctx);
  await nextFrame();

  const wishRings = createPaperWishRings(H);
  const windStreams = createSkyWindStreams(H);

  const mods = { spring, summer, autumn, winter };
  const seasonGroups = [
    { id: 'spring', x: 0,   mod: spring },
    { id: 'summer', x: 52,  mod: summer },
    { id: 'autumn', x: 104, mod: autumn },
    { id: 'winter', x: 156, mod: winter },
  ];
  for (const sg of seasonGroups) {
    enqueueWarmTextures(sg.mod.group);
    enqueueWarmTextures(sg.mod.life?.group);
  }
  enqueueWarmTextures(wishRings.group);

  const interactables = [
    ...spring.interactables,
    ...summer.interactables,
    ...autumn.interactables,
    ...winter.interactables,
  ];
  const _colBg = new H.THREE.Color(), _colA = new H.THREE.Color(), _colB = new H.THREE.Color();

  // Staggered real pop-up book unfolding on initial open!
  const playOpeningFold = () => {
    for (const h of spring.foldablePopups) h.reset(0);
    spring.foldablePopups.forEach((h, i) => H.fold(h, true, 0.06 + i * 0.055));
  };

  const getSeasonAtX = (x) => (x < 26 ? 'spring' : x < 78 ? 'summer' : x < 130 ? 'autumn' : 'winter');

  let lastMoodX = NaN;
  const applyMoodAtX = (x) => {
    skyDome.update(x);
    const cx = clamp(x, 0, 156);
    if (Math.abs(cx - lastMoodX) < 0.04) return;
    lastMoodX = cx;
    for (let i = 0; i < SEASON_STOPS.length - 1; i++) {
      const a = SEASON_STOPS[i], b = SEASON_STOPS[i + 1];
      if (cx >= a.x && cx <= b.x) {
        const seam = (a.x + b.x) * 0.5;
        const k = smootherstep((cx - (seam - 13)) / 26);
        H.mixMood(a.mood, b.mood, k);
        _colBg.lerpColors(_colA.set(a.beyond), _colB.set(b.beyond), k);
        beyondCtrl.beyond.material.color.copy(_colBg);
        return;
      }
    }
  };

  // Pre-upload EVERY texture to GPU & pre-compile ALL shaders while #play-loading is still covering the stage!
  const prewarmGpu = async ({ flight, onProgress: onWarm } = {}) => {
    enqueueWarmTextures(H.scene);
    const totalTex = texWarmQueue.length;
    let doneTex = 0;
    const budgetMs = isMobilePerf ? 14 : 20;
    onWarm?.(0.78, '正在整理纸艺贴图');
    while (texWarmQueue.length) {
      const tStart = performance.now();
      while (texWarmQueue.length) {
        H.renderer?.initTexture?.(texWarmQueue.shift());
        doneTex++;
        if (performance.now() - tStart >= budgetMs) break;
      }
      onWarm?.(0.78 + (doneTex / Math.max(1, totalTex)) * 0.14, '正在整理纸艺贴图');
      if (texWarmQueue.length) await nextFrame();
    }

    onWarm?.(0.94, '正在预热立体舞台');
    await nextFrame();
    applyMoodAtX(0);
    for (const sg of seasonGroups) {
      sg.mod.group.visible = true;
      sg.mod.life.group.visible = true;
    }
    wishRings.group.visible = true;
    for (const r of wishRings.rings) r.group.visible = true;
    flight?.setRigVisibleForPrewarm?.(true);

    H.renderer.shadowMap.needsUpdate = true;
    H.renderer.compile(H.scene, H.camera);
    window.__papercraft?.post?.render(0);

    // Restore normal initial cover visibility (only Spring visible, plane & rings hidden)
    flight?.setRigVisibleForPrewarm?.(false);
    wishRings.group.visible = false;
    for (const sg of seasonGroups) {
      sg.mod.group.visible = sg.id === 'spring';
      sg.mod.life.group.visible = sg.id === 'spring';
    }
    onWarm?.(0.99, '即将展开四季画卷');
    await nextFrame();
    await nextFrame();
  };

  const update = (t, dt, camX, state) => {
    applyMoodAtX(camX);
    const activeSeason = getSeasonAtX(camX);
    for (const sg of seasonGroups) {
      const vis = Math.abs(sg.x - camX) < 68;
      sg.mod.group.visible = vis;
      sg.mod.life.group.visible = sg.id === activeSeason;
      if (sg.mod.life.group.visible) sg.mod.life.update(dt, H.target);
      if (vis) sg.mod.update(t, dt, state);
    }
    wishRings.update(t, dt, camX, state.mode === 'flying' || state.mode === 'aim');
    windStreams.update(t, camX, state.mode === 'flying');
    bursts.update(dt);
  };

  const resetFlight = () => {
    spring.reset();
    summer.reset();
    autumn.reset();
    winter.reset();
    wishRings.reset();
  };

  return {
    spring, summer, autumn, winter,
    wishRings, bursts, interactables,
    getSeasonAtX, update, resetFlight, playOpeningFold, prewarmGpu,
    startBackgroundLoad: () => {},
    prioritizeSeason: () => {},
    ensureSeason: (id) => Promise.resolve(mods[id] || null),
    getLoadedSeasons: () => ['spring', 'summer', 'autumn', 'winter'],
    getLaunchOrigin: spring.getLaunchOrigin,
    getTreeStarWorldPos: () => winter.getTreeStarWorldPos(),
    getSeasonCenterX: (id) => ({ spring: 0, summer: 52, autumn: 104, winter: 156 }[id] ?? 0),
  };
}
