// papercraft_film / timeline_act2.js
// Act 2 Structured Intimate Timeline (9.80s — Woodland Bench & Green Leaf Letters, ZERO slow-walking!):
//   Poem (Tagore): 树叶在风里写满绿色的信 / 一个负责念出声，一个负责笑出声

export const ACT2_DURATION = 9.8;

export const ACT2_BEATS = [
  {
    id: 'B1',
    t0: 0.00,
    t1: 2.85,
    pose: 'idle',
    title: '纸飞机入林落地 · 长椅歇脚',
    sisDesc: '安静端坐长椅右侧',
    broDesc: '单臂搭椅背耍酷仰头',
    envNote: '林间树影展开；金色纸飞机从近景柔焦掠入草地停在长椅左旁，一片大绿叶旋落向姐姐掌心',
  },
  {
    id: 'B2',
    t0: 2.85,
    t1: 4.75,
    pose: 'read',
    title: '绿叶落入掌心 · 姐静读绿信',
    sisDesc: '双手捧大绿叶低头静读',
    broDesc: '维持装酷坐姿、斜眼偷瞄',
    envNote: '姐姐捧起绿叶安安静静端详叶脉；弟弟表面继续倚靠椅背装酷，眼角忍不住斜瞄姐姐手里的叶子',
  },
  {
    id: 'B3',
    t0: 4.75,
    t1: 6.45,
    pose: 'share',
    title: '递叶轻声念信 · 弟破防微怔',
    sisDesc: '侧身递出绿叶指点念信',
    broDesc: '被递到跟前的绿叶逗得微怔',
    envNote: '姐姐把绿叶递向弟弟跟前轻声念信；树冠上方另一片调皮绿叶正打着旋飘向弟弟头顶',
  },
  {
    id: 'B4',
    t0: 6.45,
    t1: 9.80,
    pose: 'laugh',
    title: '绿叶落头破功大笑 · 姐温柔浅笑',
    sisDesc: '眉眼弯弯、嘴角温柔浅笑',
    broDesc: '头顶落叶彻底破功仰头大笑',
    envNote: '绿叶稳稳落在弟弟乱发上，耍酷弟弟瞬间破功哈哈大笑，姐姐安静望着他露出温柔浅笑，漫天绿风轻扬',
  },
];

export function getAct2BeatAt(t) {
  for (const b of ACT2_BEATS) {
    if (t >= b.t0 && t <= b.t1) return b;
  }
  return ACT2_BEATS[ACT2_BEATS.length - 1];
}

function cr1(p0, p1, p2, p3, f) {
  const f2 = f * f, f3 = f2 * f;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * f +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * f3
  );
}

// Golden 3D paper airplane arriving from Act 1 (`0.00s..2.18s`):
// Bench spans x = [-2.97, +2.97] at z = 0.85; airplane lands cleanly on sunlit grass at `(-4.65, 0.14, 1.65)` (`1.68m` clear of left bench leg!).
const PLANE_LAND_WAYPOINTS = [
  [-13.8, 6.80, 15.2],
  [ -9.4, 5.50, 11.4], // u = 0.00 (t = 0.00s): close foreground bokeh entry!
  [ -3.2, 3.80,  5.8], // u = 0.33: sweeping across mid-clearing in front of the bench
  [ -5.8, 1.50,  2.9], // u = 0.66: banking gently left beside the wooden bench
  [ -4.65,0.24,  1.65],// u = 1.00 (t = 2.18s): rests cleanly atop sunlit grass (terrain y ≈ 0.16)!
  [ -4.40,0.24,  1.60],
];

export const PLANE_LAND_TIME = 2.18;

export function evalAct2Plane(t) {
  if (t >= PLANE_LAND_TIME) {
    return { pos: [-4.65, 0.24, 1.65], landed: true };
  }
  const u = Math.max(0, Math.min(1, t / PLANE_LAND_TIME));
  const ue = 1 - Math.pow(1 - u, 1.65);
  const segs = PLANE_LAND_WAYPOINTS.length - 3;
  const sc = Math.min(segs - 1e-5, ue * segs);
  const idx = Math.floor(sc), f = sc - idx;
  const p0 = PLANE_LAND_WAYPOINTS[idx], p1 = PLANE_LAND_WAYPOINTS[idx + 1], p2 = PLANE_LAND_WAYPOINTS[idx + 2], p3 = PLANE_LAND_WAYPOINTS[idx + 3];
  return {
    pos: [
      cr1(p0[0], p1[0], p2[0], p3[0], f),
      cr1(p0[1], p1[1], p2[1], p3[1], f),
      cr1(p0[2], p1[2], p2[2], p3[2], f),
    ],
    landed: false,
  };
}

// Hero Leaf 1 ("The Green Letter" — `1.10s..2.85s` spiraling down to exact world leaf centroid `(1.68, 3.29, 0.94)` in Sister's hands!):
export function evalLetterLeaf(t) {
  if (t < 1.10 || t >= 2.85) return null;
  const u = (t - 1.10) / (2.85 - 1.10);
  const x = 3.25 - 1.57 * u + Math.sin(u * Math.PI * 2.0) * 0.58 * (1 - u);
  const y = 7.05 - 3.76 * (u * (1.22 - 0.22 * u));
  const z = 3.55 - 2.61 * u + Math.cos(u * Math.PI * 2.0) * 0.42 * (1 - u);
  return { pos: [x, y, z], roll: Math.sin(t * 4.2) * 0.42, yaw: t * 1.7 };
}

// Hero Leaf 2 ("The Prank Leaf" — `5.20s..6.45s` fluttering playfully onto exact world leaf centroid `(-1.07, 4.31, 0.94)` on Brother's hair!):
export function evalPrankLeaf(t) {
  if (t < 5.20 || t >= 6.45) return null;
  const u = (t - 5.20) / (6.45 - 5.20);
  const x = -2.35 + 1.28 * u + Math.sin(u * Math.PI * 2.0) * 0.48 * (1 - u);
  const y = 7.25 - 2.94 * (u * (1.20 - 0.20 * u));
  const z = 2.75 - 1.81 * u + Math.cos(u * Math.PI * 2.0) * 0.35 * (1 - u);
  return { pos: [x, y, z], roll: Math.cos(t * 4.8) * 0.44, yaw: -t * 1.8 };
}
