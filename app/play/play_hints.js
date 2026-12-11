// papercraft_film / play / play_hints.js
// Diegetic Paper-Craft Affordances: Every seasonal easter egg invites interaction through its own
// natural visual cue (whale spout, conch sound arcs, burner flicker, falling ginkgo leaf, constellation trace,
// spinning gear note, stream ripples & wind wisps) — fading out permanently once discovered.

const DISCOVERY_TOASTS = {
  'spring:siblings': '纸飞机飞出啦 · 点右上即可亲自放飞',
  'spring:sailboat': '云朵纸船启航',
  'spring:stream': '溪水泛波 · 放出一叶纸船',
  'summer:whale': '跃海蓝鲸现身',
  'summer:conch': '按住粉海螺 · 倾听海浪潮音',
  'summer:siblings': '海风拂过长椅',
  'autumn:balloon': '按住热气球 · 点火缓缓升空',
  'autumn:ginkgo': '银杏飘落 · 轻点空中金叶接住它',
  'autumn:hero_leaf': '接住一枚秋日金叶书签',
  'autumn:siblings': '秋光落满银杏小路',
  'winter:treetop': '圣诞树顶星已点亮',
  'winter:stars': '连点夜空星星 · 绘出冬夜星座',
  'winter:gear': '金齿轮转动 · 奏响冬夜旋律',
  'winter:siblings': '冬夜星光温柔相伴',
};

function makeTex(THREE, size, drawFn) {
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  drawFn(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSprite(THREE, tex, { renderOrder = 12, depthTest = true } = {}) {
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest });
  const sp = new THREE.Sprite(mat);
  sp.renderOrder = renderOrder;
  sp.visible = false;
  return { sp, mat };
}

function createCueTextures(THREE) {
  // 1. Hand-painted watercolor ripple ring (stream & sea surface)
  const ripple = makeTex(THREE, 128, (g, s) => {
    g.strokeStyle = 'rgba(255, 253, 246, 0.92)'; g.lineWidth = 5;
    g.beginPath(); g.arc(s / 2, s / 2, 46, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(196, 240, 242, 0.55)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(s / 2, s / 2, 34, 0, Math.PI * 2); g.stroke();
  });
  // 2. Whale twin water-spout plume
  const spout = makeTex(THREE, 128, (g) => {
    g.lineCap = 'round';
    const drawJet = (sign) => {
      g.strokeStyle = 'rgba(248, 254, 255, 0.92)'; g.lineWidth = 6.5;
      g.beginPath(); g.moveTo(64, 114); g.quadraticCurveTo(64 + sign * 8, 56, 64 + sign * 36, 30); g.stroke();
      g.strokeStyle = 'rgba(168, 234, 244, 0.72)'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(64, 108); g.quadraticCurveTo(64 + sign * 14, 62, 64 + sign * 44, 46); g.stroke();
      for (const [dx, dy, r] of [[34, 24, 4.5], [46, 36, 3.5], [22, 22, 3.2]]) {
        g.fillStyle = 'rgba(255, 254, 250, 0.88)';
        g.beginPath(); g.arc(64 + sign * dx, dy, r, 0, Math.PI * 2); g.fill();
      }
    };
    drawJet(-1); drawJet(1);
  });
  // 3. Soft coral-pink & ivory acoustic wave arcs for Pink Conch (reads clearly over bright sand & sea)
  const soundArc = makeTex(THREE, 128, (g) => {
    g.lineCap = 'round';
    for (const [r, w, col] of [[24, 6.5, 'rgba(232,126,142,0.90)'], [40, 5.2, 'rgba(244,158,172,0.84)'], [56, 3.8, 'rgba(255,244,248,0.88)']]) {
      g.strokeStyle = col; g.lineWidth = w;
      g.beginPath(); g.arc(28, 78, r, -Math.PI * 0.44, Math.PI * 0.14); g.stroke();
    }
  });
  // 4. Delicate 3-strand wind wisp for Spring Cloud Sailboat
  const wind = makeTex(THREE, 128, (g) => {
    g.lineCap = 'round';
    const strands = [[18, 46, 98, 42, 16, 4.5], [12, 66, 112, 64, 18, 5.2], [24, 86, 94, 84, 12, 3.8]];
    for (const [x0, y0, x1, y1, curl, lw] of strands) {
      g.strokeStyle = 'rgba(255, 252, 236, 0.90)'; g.lineWidth = lw;
      g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 30, y0 - 12, x1 - 30, y1 + 10, x1, y1); g.stroke();
      g.beginPath(); g.arc(x1 - curl * 0.2, y1 - curl * 0.45, curl * 0.45, 0.3, Math.PI * 1.45, true); g.stroke();
    }
  });
  // 5. Warm burner ember & rising thermal wave for Autumn Hot-Air Balloon
  const ember = makeTex(THREE, 128, (g) => {
    const rad = g.createRadialGradient(64, 78, 4, 64, 72, 46);
    rad.addColorStop(0.0, 'rgba(255, 252, 214, 0.98)');
    rad.addColorStop(0.35, 'rgba(255, 192, 72, 0.85)');
    rad.addColorStop(0.75, 'rgba(242, 118, 34, 0.30)');
    rad.addColorStop(1.0, 'rgba(242, 118, 34, 0)');
    g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255, 232, 152, 0.78)'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 62, 32, -Math.PI * 0.76, -Math.PI * 0.24); g.stroke();
  });
  // 6. Miniature hand-cut ginkgo fan leaf for Autumn Ginkgo Tree
  const leaf = makeTex(THREE, 128, (g) => {
    g.translate(64, 74);
    g.fillStyle = '#f8d65a'; g.strokeStyle = '#7e4e18'; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, 20); g.lineTo(-42, -16); g.quadraticCurveTo(-18, -46, -2, -26);
    g.lineTo(0, -14); g.lineTo(2, -26); g.quadraticCurveTo(18, -46, 42, -16); g.closePath();
    g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 20); g.lineTo(0, 42); g.stroke();
  });
  // 7. Delicate golden musical eighth-note for Winter Gear
  const note = makeTex(THREE, 128, (g) => {
    g.fillStyle = '#ffe588'; g.strokeStyle = '#fff5cc'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.ellipse(48, 86, 17, 12, -0.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(62, 82); g.lineTo(62, 26); g.quadraticCurveTo(92, 34, 88, 58); g.stroke();
  });
  // 8. Fine 4-point star sparkle for Winter Treetop Star & Constellation Tracer
  const spark = makeTex(THREE, 128, (g) => {
    const rad = g.createRadialGradient(64, 64, 2, 64, 64, 52);
    rad.addColorStop(0, 'rgba(255, 252, 224, 0.98)');
    rad.addColorStop(0.35, 'rgba(255, 226, 126, 0.52)');
    rad.addColorStop(1, 'rgba(255, 226, 126, 0)');
    g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255, 250, 222, 0.95)';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 54 : 10, a = (i * Math.PI) / 4;
      const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
  });
  // 9. Tiny warm sakura / star-petal mote for Siblings
  const petal = makeTex(THREE, 96, (g) => {
    g.fillStyle = 'rgba(255, 214, 226, 0.92)'; g.strokeStyle = 'rgba(255, 252, 246, 0.90)'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(48, 48, 22, 13, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
  });
  return { ripple, spout, soundArc, wind, ember, leaf, note, spark, petal };
}

function resolveGroupKey(item) {
  if (!item) return null;
  if (item.id === 'winter_treetop_star') return 'winter:treetop';
  if (item.kind === 'music_star') return 'winter:stars';
  if (item.kind === 'music_gear') return 'winter:gear';
  if (item.kind === 'hero_leaf') return 'autumn:hero_leaf';
  return `${item.season}:${item.kind}`;
}

export function createPlayHints(H, interactables) {
  const { THREE } = H;
  const group = new THREE.Group();
  group.name = 'play_diegetic_hints';
  H.scene.add(group);

  const tex = createCueTextures(THREE);
  const discovered = new Set();
  const cues = [];
  const findTarget = (season, id, kind) =>
    interactables.find((it) => it.season === season && (id ? it.id === id : it.kind === kind));

  // Helper for flat water-surface ripple rings
  const makeWaterRipples = (season, key, pos, count, maxScale, period, color = '#fffdf6') => {
    const rings = Array.from({ length: count }, (_, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 1.6),
        new THREE.MeshBasicMaterial({ map: tex.ripple, color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(pos[0], pos[1], pos[2]);
      m.visible = false; group.add(m);
      return { m, ph: i / count };
    });
    cues.push({
      season, key,
      hide: () => rings.forEach((r) => { r.m.visible = false; }),
      update: (t) => {
        for (const r of rings) {
          const u = ((t / period) + r.ph) % 1;
          r.m.visible = true;
          r.m.scale.setScalar(0.55 + u * maxScale);
          r.m.material.opacity = Math.sin(u * Math.PI) * 0.68;
        }
      },
    });
  };

  // --- SPRING ---
  const spStream = findTarget('spring', 'spring_stream');
  if (spStream) makeWaterRipples('spring', 'spring:stream', [spStream.worldPos[0], 0.09, spStream.worldPos[2] - 0.6], 2, 1.35, 2.8);

  const spBoat = findTarget('spring', null, 'sailboat');
  if (spBoat) {
    const w = makeSprite(THREE, tex.wind, { depthTest: false });
    group.add(w.sp);
    cues.push({
      season: 'spring', key: 'spring:sailboat',
      hide: () => { w.sp.visible = false; },
      update: (t) => {
        const u = (t * 0.38) % 1, p = spBoat.worldPos;
        w.sp.visible = u < 0.72;
        if (!w.sp.visible) return;
        const k = u / 0.72;
        w.sp.position.set(p[0] - 1.5 + k * 3.0, p[1] + 0.5 + Math.sin(k * Math.PI) * 0.35, p[2] + 0.45);
        w.sp.scale.set(1.55, 1.05, 1);
        w.mat.opacity = Math.sin(k * Math.PI) * 0.72;
      },
    });
  }

  // --- SUMMER ---
  const suSea = findTarget('summer', 'summer_sea');
  if (suSea) {
    const p = suSea.worldPos;
    makeWaterRipples('summer', 'summer:whale', [p[0] - 0.8, 0.14, p[2] + 1.0], 2, 2.3, 3.1, '#e6fcff');
    const jet = makeSprite(THREE, tex.spout, { depthTest: true });
    group.add(jet.sp);
    cues.push({
      season: 'summer', key: 'summer:whale',
      hide: () => { jet.sp.visible = false; },
      update: (t) => {
        const u = (t % 3.1) / 3.1;
        jet.sp.visible = u < 0.52;
        if (!jet.sp.visible) return;
        const k = u / 0.52;
        const rise = Math.sin(k * Math.PI);
        jet.sp.position.set(p[0] - 0.8, 0.55 + rise * 1.15, p[2] + 1.0);
        jet.sp.scale.set(1.55 + k * 0.75, 1.3 + rise * 1.1, 1);
        jet.mat.opacity = Math.sin(k * Math.PI) * 0.82;
      },
    });
  }

  const suConch = findTarget('summer', null, 'conch');
  if (suConch) {
    const arcs = [0, 0.5].map((ph) => { const a = makeSprite(THREE, tex.soundArc, { depthTest: false }); group.add(a.sp); return { ...a, ph }; });
    cues.push({
      season: 'summer', key: 'summer:conch',
      hide: () => arcs.forEach((a) => { a.sp.visible = false; }),
      update: (t) => {
        const p = suConch.worldPos;
        for (const a of arcs) {
          const u = ((t * 0.42) + a.ph) % 1;
          a.sp.visible = true;
          a.sp.position.set(p[0] + 0.55 + u * 0.85, p[1] + 0.45 + u * 0.65, p[2] + 0.45);
          a.sp.scale.setScalar(0.72 + u * 0.82);
          a.mat.opacity = Math.sin(u * Math.PI) * 0.78;
        }
      },
    });
  }

  // --- AUTUMN ---
  const auBalloon = findTarget('autumn', 'autumn_balloon');
  if (auBalloon) {
    const emb = makeSprite(THREE, tex.ember, { depthTest: true });
    group.add(emb.sp);
    cues.push({
      season: 'autumn', key: 'autumn:balloon',
      hide: () => { emb.sp.visible = false; },
      update: (t) => {
        const u = (t % 2.5) / 2.5, p = auBalloon.worldPos;
        const pulse = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
        emb.sp.visible = pulse > 0.02;
        if (!emb.sp.visible) return;
        emb.sp.position.set(p[0] + Math.sin(t * 0.45) * 0.65, 3.65 + pulse * 0.55, p[2] + 0.55);
        emb.sp.scale.setScalar(1.25 + pulse * 0.95);
        emb.mat.opacity = pulse * 0.90;
      },
    });
  }

  const auTree = findTarget('autumn', 'autumn_tree_1') || findTarget('autumn', null, 'ginkgo');
  if (auTree) {
    const leaves = [0, 0.5].map((ph) => { const l = makeSprite(THREE, tex.leaf, { depthTest: false }); group.add(l.sp); return { ...l, ph }; });
    cues.push({
      season: 'autumn', key: 'autumn:ginkgo',
      hide: () => leaves.forEach((l) => { l.sp.visible = false; }),
      update: (t) => {
        const p = auTree.worldPos;
        for (const l of leaves) {
          const u = ((t * 0.34) + l.ph) % 1;
          l.sp.visible = true;
          l.sp.position.set(p[0] + Math.sin(u * Math.PI * 3 + l.ph * 6) * 0.95, p[1] + 1.8 - u * 2.8, p[2] + 0.65);
          l.sp.scale.setScalar(0.58 + Math.sin(u * Math.PI) * 0.16);
          l.mat.rotation = Math.sin(u * Math.PI * 4) * 0.55;
          l.mat.opacity = Math.sin(u * Math.PI) * 0.82;
        }
      },
    });
  }

  // --- WINTER ---
  const wiStars = ['winter_star_1', 'winter_star_2', 'winter_star_3'].map((id) => findTarget('winter', id)).filter(Boolean);
  if (wiStars.length >= 2) {
    const pts = wiStars.map((s) => new THREE.Vector3(s.worldPos[0], s.worldPos[1], s.worldPos[2] + 0.25));
    const lineMat = new THREE.LineBasicMaterial({ color: '#ffeaa0', transparent: true, opacity: 0 });
    const traceLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
    const runner = makeSprite(THREE, tex.spark, { depthTest: false });
    traceLine.visible = false; group.add(traceLine, runner.sp);
    cues.push({
      season: 'winter', key: 'winter:stars',
      hide: () => { traceLine.visible = false; runner.sp.visible = false; },
      update: (t) => {
        const u = (t % 3.6) / 3.6;
        const show = u < 0.62;
        traceLine.visible = show; runner.sp.visible = show;
        if (!show) return;
        const k = u / 0.62;
        lineMat.opacity = Math.sin(k * Math.PI) * 0.44;
        const seg = k * (pts.length - 1), idx = Math.min(pts.length - 2, Math.floor(seg)), f = seg - idx;
        runner.sp.position.lerpVectors(pts[idx], pts[idx + 1], f);
        runner.sp.scale.setScalar(0.55 + Math.sin(k * Math.PI) * 0.28);
        runner.mat.opacity = Math.sin(k * Math.PI) * 0.90;
      },
    });
  }

  const wiGear = findTarget('winter', null, 'music_gear');
  if (wiGear) {
    const notes = [0, 0.5].map((ph) => { const n = makeSprite(THREE, tex.note, { depthTest: false }); group.add(n.sp); return { ...n, ph }; });
    cues.push({
      season: 'winter', key: 'winter:gear',
      hide: () => notes.forEach((n) => { n.sp.visible = false; }),
      update: (t) => {
        const p = wiGear.worldPos;
        for (const n of notes) {
          const u = ((t * 0.36) + n.ph) % 1;
          n.sp.visible = true;
          n.sp.position.set(p[0] + Math.sin(u * Math.PI * 2) * 0.55, p[1] + 1.4 + u * 2.4, p[2] + 1.2);
          n.sp.scale.setScalar(0.92 + u * 0.28);
          n.mat.opacity = Math.sin(u * Math.PI) * 0.90;
        }
      },
    });
  }

  const wiTop = findTarget('winter', 'winter_treetop_star');
  if (wiTop) {
    const starGlow = makeSprite(THREE, tex.spark, { depthTest: false });
    group.add(starGlow.sp);
    cues.push({
      season: 'winter', key: 'winter:treetop',
      hide: () => { starGlow.sp.visible = false; },
      update: (t) => {
        const p = wiTop.worldPos, pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
        starGlow.sp.visible = true;
        starGlow.sp.position.set(p[0], p[1], p[2] + 0.35);
        starGlow.sp.scale.setScalar(1.05 + pulse * 0.55);
        starGlow.mat.rotation = t * 0.35;
        starGlow.mat.opacity = 0.32 + pulse * 0.52;
      },
    });
  }

  // Subtle season-themed floating mote in clear air beside siblings (never covering faces!)
  for (const [season, id, tk, off] of [
    ['spring', 'spring_siblings', 'petal', [1.85, 1.85, 0.35]],
    ['summer', 'summer_siblings', 'spark', [2.35, 1.55, 0.35]],
    ['autumn', 'autumn_siblings', 'leaf',  [2.15, 1.95, 0.35]],
    ['winter', 'winter_siblings', 'spark', [2.15, 1.95, 0.35]],
  ]) {
    const tgt = findTarget(season, id);
    if (!tgt) continue;
    const spObj = makeSprite(THREE, tex[tk], { depthTest: false });
    group.add(spObj.sp);
    cues.push({
      season, key: `${season}:siblings`,
      hide: () => { spObj.sp.visible = false; },
      update: (t) => {
        const u = (t * 0.36) % 1, p = tgt.worldPos;
        spObj.sp.visible = true;
        spObj.sp.position.set(p[0] + off[0] + Math.sin(u * Math.PI * 2) * 0.25, p[1] + off[1] + u * 0.65, p[2] + off[2]);
        spObj.sp.scale.setScalar(0.42 + Math.sin(u * Math.PI) * 0.14);
        spObj.mat.opacity = Math.sin(u * Math.PI) * 0.72;
      },
    });
  }

  const markDiscovered = (item) => {
    const key = resolveGroupKey(item);
    if (!key) return null;
    const firstTime = !discovered.has(key);
    discovered.add(key);
    return firstTime ? (DISCOVERY_TOASTS[key] || null) : null;
  };

  const update = (t, activeSeason, visible) => {
    group.visible = !!visible;
    if (!visible) return;
    for (const c of cues) {
      if (c.season === activeSeason && !discovered.has(c.key)) c.update(t);
      else c.hide();
    }
  };

  return {
    group,
    markDiscovered,
    getDiscoveredCount: () => discovered.size,
    update,
  };
}
