// papercraft_film / play / play_hints.js
// Subtle, Tasteful Paper-Craft Discovery Glints & Whisper Prompts for Interactive Exploration.
// Gently draws attention to undiscovered seasonal easter eggs, fading away forever once discovered.

const CURATED_HINTS = [
  // Spring
  { season: 'spring', matchId: 'spring_siblings', groupKey: 'spring:siblings', offset: [0, 0.45, 0.38], size: 0.72 },
  { season: 'spring', matchKind: 'sailboat',      groupKey: 'spring:sailboat', offset: [0, 0.0, 0.35],  size: 0.72 },
  { season: 'spring', matchId: 'spring_stream',   groupKey: 'spring:stream',   offset: [0, 0.25, 0.20], size: 0.76 },
  // Summer
  { season: 'summer', matchId: 'summer_sea',      groupKey: 'summer:whale',    offset: [0, 0.35, 0.45], size: 0.92 },
  { season: 'summer', matchKind: 'conch',         groupKey: 'summer:conch',    offset: [0, 0.25, 0.35], size: 0.68 },
  { season: 'summer', matchId: 'summer_siblings', groupKey: 'summer:siblings', offset: [0, 0.45, 0.38], size: 0.72 },
  // Autumn
  { season: 'autumn', matchId: 'autumn_balloon',  groupKey: 'autumn:balloon',  offset: [0, 0.25, 0.40], size: 0.86 },
  { season: 'autumn', matchKind: 'ginkgo',        groupKey: 'autumn:ginkgo',   offset: [0, 0.35, 0.38], size: 0.78 },
  { season: 'autumn', matchId: 'autumn_siblings', groupKey: 'autumn:siblings', offset: [0, 0.45, 0.38], size: 0.72 },
  // Winter
  { season: 'winter', matchId: 'winter_treetop_star', groupKey: 'winter:treetop', offset: [0, 0.05, 0.38], size: 0.82 },
  { season: 'winter', matchId: 'winter_star_2',       groupKey: 'winter:stars',   offset: [0, 0.0, 0.35],  size: 0.72 },
  { season: 'winter', matchKind: 'music_gear',        groupKey: 'winter:gear',    offset: [0, 0.0, 0.35],  size: 0.76 },
];

export const SEASON_WHISPERS = {
  spring: '轻点拱桥姐弟、云朵纸船或溪水 · 拖动可转 3D 视角',
  summer: '轻点深海召蓝鲸 · 按住粉海螺听海浪 · 双指可缩放',
  autumn: '按住热气球点火升空 · 点银杏树摇落并接住金叶',
  winter: '点夜空星星连星座 · 拨金齿轮奏乐 · 点亮树顶星',
};

const DISCOVERY_TOASTS = {
  'spring:siblings': '拱桥上的姐弟向你招手',
  'spring:sailboat': '云朵纸船随风启航',
  'spring:stream': '溪水微澜 · 纸船轻漾',
  'summer:whale': '跃海蓝鲸现身',
  'summer:conch': '按住粉海螺 · 倾听海浪潮音',
  'summer:siblings': '海风拂过长椅',
  'autumn:balloon': '按住热气球 · 点火缓缓升空',
  'autumn:ginkgo': '银杏叶飘落 · 轻点空中金叶可接住',
  'autumn:hero_leaf': '接住一枚秋日金叶书签',
  'autumn:siblings': '秋光落满银杏小路',
  'winter:treetop': '圣诞树顶星已点亮',
  'winter:stars': '连点夜空星星 · 绘出冬夜星座',
  'winter:gear': '金色齿轮转动 · 奏响冬夜旋律',
  'winter:siblings': '冬夜星光温柔相伴',
};

function createGlintTexture(THREE) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  // Delicate warm-gold halo + subtle amber ring so it reads softly on both bright cotton paper & dark winter night
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 58);
  rad.addColorStop(0.00, 'rgba(255, 250, 224, 0.96)');
  rad.addColorStop(0.20, 'rgba(250, 206, 94, 0.72)');
  rad.addColorStop(0.45, 'rgba(242, 184, 66, 0.16)');
  rad.addColorStop(0.68, 'rgba(232, 168, 48, 0.44)');
  rad.addColorStop(0.76, 'rgba(255, 240, 186, 0.28)');
  rad.addColorStop(1.00, 'rgba(242, 184, 66, 0.00)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
  group.name = 'play_discovery_glints';
  H.scene.add(group);

  const tex = createGlintTexture(THREE);
  const discovered = new Set();
  const beacons = [];

  for (let i = 0; i < CURATED_HINTS.length; i++) {
    const spec = CURATED_HINTS[i];
    const target = interactables.find((it) =>
      it.season === spec.season && (spec.matchId ? it.id === spec.matchId : it.kind === spec.matchKind)
    );
    if (!target || !target.worldPos) continue;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 12;
    sprite.visible = false;
    group.add(sprite);
    beacons.push({
      spec,
      target,
      sprite,
      mat,
      phase: i * 1.15,
    });
  }

  const markDiscovered = (item) => {
    const key = resolveGroupKey(item);
    if (!key) return null;
    const firstTime = !discovered.has(key);
    discovered.add(key);
    return firstTime ? (DISCOVERY_TOASTS[key] || null) : null;
  };

  const getSeasonWhisper = (seasonId) => {
    const seasonBeacons = beacons.filter((b) => b.spec.season === seasonId);
    const remaining = seasonBeacons.filter((b) => !discovered.has(b.spec.groupKey));
    if (seasonBeacons.length > 0 && remaining.length === 0) {
      return '本季彩蛋已悉数点亮 · 拖动可旋转视角，双指可缩放';
    }
    return SEASON_WHISPERS[seasonId] || '';
  };

  const update = (t, activeSeason, visible) => {
    group.visible = !!visible;
    if (!visible) return;
    for (const b of beacons) {
      const show = b.spec.season === activeSeason && !discovered.has(b.spec.groupKey);
      b.sprite.visible = show;
      if (!show) continue;
      const wp = b.target.worldPos;
      if (!wp) { b.sprite.visible = false; continue; }
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.5 + b.phase);
      b.sprite.position.set(wp[0] + b.spec.offset[0], wp[1] + b.spec.offset[1], wp[2] + b.spec.offset[2]);
      const sc = b.spec.size * (0.84 + pulse * 0.34);
      b.sprite.scale.set(sc, sc, 1);
      b.mat.opacity = 0.24 + pulse * 0.34;
    }
  };

  return {
    group,
    markDiscovered,
    getSeasonWhisper,
    getRemainingCount: (seasonId) => beacons.filter((b) => b.spec.season === seasonId && !discovered.has(b.spec.groupKey)).length,
    update,
  };
}
