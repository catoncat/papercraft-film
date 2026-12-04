// papercraft_film / timeline_act1.js
// V18 Act 1 Condensed Poetic Timeline (10.80s, ZERO slow-walking!):
//   B1 (0.00–1.25s): Brother flicks golden paper airplane high overhead; Sister watches it clear her head & starts running.
//   B2 (1.25–2.35s): Sister bounds lightly ahead; Brother tucks hands in pockets smirking coolly for just 1.1s.
//   B3 (2.35–4.70s): OVERLAPPING CHASE — Airplane leads high ahead, Sister bounds onto wooden bridge, Brother pulls hands out & sprints behind!
//   B4 (4.70–6.65s): Sister waits quietly on bridge crown; Brother lands beside her at 5.65s & tucks hands in pockets acting cool for 1.0s!
//   B5 (6.65–10.80s): Sister takes off running down the right bridge ramp, Brother bounds alongside her off-screen into the woods,
//                    leaving 1.3s of serene empty-bridge wind, spinning pinwheels, emerging paper boat & Tagore's poem!

export const DURATION = 10.8;

export const SISTER_ACTIONS = {
  quiet_stand: { gaitMode: 'idle',    idlePose: 'stand', yawOverride: 0.06,  allowMaxSpeed: 0.2 },
  quiet_wait:  { gaitMode: 'idle',    idlePose: 'wait',  yawOverride: -0.04, allowMaxSpeed: 0.2 },
  light_run:   { gaitMode: 'hop_run', airPose: 'run',    dwellPose: 'pass', stepLen: 1.50, hopHeight: 0.38, dwellFrac: 0.24, allowMaxSpeed: 8.5 },
};

export const BROTHER_ACTIONS = {
  cool_aim:    { gaitMode: 'idle',    idlePose: 'aim',   yawOverride: 0.06, handsInPocket: true,  allowMaxSpeed: 0.2 },
  cool_flick:  { gaitMode: 'idle',    idlePose: 'flick', yawOverride: 0.06, handsInPocket: true,  allowMaxSpeed: 0.2 },
  cool_stand:  { gaitMode: 'idle',    idlePose: 'pass',  yawOverride: 0.04, handsInPocket: true,  allowMaxSpeed: 0.2 },
  normal_run:  { gaitMode: 'hop_run', airPose: 'swing_run', dwellPose: 'swing_pass', stepLen: 1.52, hopHeight: 0.40, dwellFrac: 0.23, handsInPocket: false, allowMaxSpeed: 9.0 },
};

export const ACT1_BEATS = [
  {
    id: 'B1',
    t0: 0.00,
    t1: 1.25,
    title: '轻甩纸飞机 · 姐目送起跑',
    sister: [
      { t0: 0.00, t1: 1.15, action: 'quiet_stand', s0: 0.165, s1: 0.165 },
      { t0: 1.15, t1: 1.25, action: 'light_run',   s0: 0.165, s1: 0.176 },
    ],
    brother: [
      { t0: 0.00, t1: 0.55, action: 'cool_aim',   s0: 0.085, s1: 0.085 },
      { t0: 0.55, t1: 1.25, action: 'cool_flick', s0: 0.085, s1: 0.085 },
    ],
    envNote: '0.55s 纸飞机高仰角越过姐姐头顶上方领飞；1.15s 姐姐轻快起跑',
  },
  {
    id: 'B2',
    t0: 1.25,
    t1: 2.35,
    title: '姐轻快领跑 · 弟揣兜得意 1.1s',
    sister: [
      { t0: 1.25, t1: 2.35, action: 'light_run',  s0: 0.176, s1: 0.298 },
    ],
    brother: [
      { t0: 1.25, t1: 2.35, action: 'cool_stand', s0: 0.085, s1: 0.085 },
    ],
    envNote: '弟弟双手揣兜得意目送仅 1.1 秒，姐姐已轻快跑开一截',
  },
  {
    id: 'B3',
    t0: 2.35,
    t1: 4.70,
    title: '同框重叠追逐：姐上桥 · 弟拔手猛追',
    sister: [
      { t0: 2.35, t1: 4.65, action: 'light_run',   s0: 0.298, s1: 0.562 },
      { t0: 4.65, t1: 4.70, action: 'quiet_stand', s0: 0.562, s1: 0.562 },
    ],
    brother: [
      // Simultaneous chase! Brother sprints while Sister is STILL bounding up onto the wooden bridge!
      { t0: 2.35, t1: 4.70, action: 'normal_run',  s0: 0.085, s1: 0.390 },
    ],
    envNote: '飞机在最前、姐姐跑上木桥、弟弟拔手在后猛追，三层同框流动',
  },
  {
    id: 'B4',
    t0: 4.70,
    t1: 6.65,
    title: '姐桥顶静等 · 弟急刹揣兜装酷 1s',
    sister: [
      { t0: 4.70, t1: 4.85, action: 'quiet_stand', s0: 0.562, s1: 0.562 },
      { t0: 4.85, t1: 6.40, action: 'quiet_wait',  s0: 0.562, s1: 0.562 },
      { t0: 6.40, t1: 6.65, action: 'quiet_stand', s0: 0.562, s1: 0.562 },
    ],
    brother: [
      { t0: 4.70, t1: 5.65, action: 'normal_run',  s0: 0.390, s1: 0.518 },
      // Lands cleanly beside Sister at 5.65s and immediately tucks hands in pockets acting unbothered for 1.0s!
      { t0: 5.65, t1: 6.65, action: 'cool_stand',  s0: 0.518, s1: 0.518 },
    ],
    envNote: '姐姐背手回头静等；弟弟冲上桥顶急刹揣兜装淡定 1 秒，姐姐默契转回身',
  },
  {
    id: 'B5',
    t0: 6.65,
    t1: 10.80,
    title: '并肩轻跑下桥入林 · 空桥微风留白',
    sister: [
      { t0: 6.65, t1: 9.40,  action: 'light_run',   s0: 0.562, s1: 0.958 },
      { t0: 9.40, t1: 10.80, action: 'quiet_stand', s0: 0.958, s1: 0.958 },
    ],
    brother: [
      // 0.12s human reaction beat as Sister takes off, then pulls hands out & bounds happily side-by-side off-screen!
      { t0: 6.65, t1: 6.77,  action: 'cool_stand', s0: 0.518, s1: 0.518 },
      { t0: 6.77, t1: 9.52,  action: 'normal_run', s0: 0.518, s1: 0.922 },
      { t0: 9.52, t1: 10.80, action: 'cool_stand', s0: 0.922, s1: 0.922 },
    ],
    envNote: '姐弟并肩轻快跃步跑下右桥坡冲出画面入林；镜头停在空桥、纸船、风车与天空诗句上收尾',
  },
];

export function buildValidatedSchedules(approxTrailLen = 45.8) {
  const sisSched = [], broSched = [];
  const checkSeg = (seg, spec, who, beatId) => {
    const dt = Math.max(1e-3, seg.t1 - seg.t0);
    const avgSpeed = (Math.abs(seg.s1 - seg.s0) * approxTrailLen) / dt;
    if (spec.gaitMode === 'waddle_walk') {
      throw new Error(`[Validation] ${who} ${beatId} uses forbidden slow-walk!`);
    }
    if (spec.handsInPocket && avgSpeed * 1.2 > spec.allowMaxSpeed) {
      throw new Error(`[Validation] ${who} ${beatId} "${seg.action}" has handsInPocket=true at ${(avgSpeed * 1.2).toFixed(2)} m/s!`);
    }
  };

  for (const b of ACT1_BEATS) {
    for (const seg of b.sister) {
      const spec = SISTER_ACTIONS[seg.action];
      if (!spec) throw new Error(`Unknown sister action: ${seg.action}`);
      checkSeg(seg, spec, 'sister', b.id);
      sisSched.push({ ...seg, ...spec, beatId: b.id, actionName: seg.action });
    }
    for (const seg of b.brother) {
      const spec = BROTHER_ACTIONS[seg.action];
      if (!spec) throw new Error(`Unknown brother action: ${seg.action}`);
      checkSeg(seg, spec, 'brother', b.id);
      broSched.push({ ...seg, ...spec, beatId: b.id, actionName: seg.action });
    }
  }

  const mergeAdjacent = (arr) => {
    const out = [];
    for (const s of arr) {
      const prev = out[out.length - 1];
      if (prev && prev.actionName === s.actionName && Math.abs(prev.t1 - s.t0) < 1e-4 && Math.abs(prev.s1 - s.s0) < 1e-4) {
        prev.t1 = s.t1;
        prev.s1 = s.s1;
      } else {
        out.push({ ...s });
      }
    }
    return out;
  };
  return { sisSched: mergeAdjacent(sisSched), broSched: mergeAdjacent(broSched) };
}

const PLANE_WAYPOINTS = [
  [-15.5, 1.50,  2.8],
  [-12.1, 4.20,  3.5], // u = 0.00 (t = 0.55s): release at Brother's raised right hand (s = 0.085)
  [ -4.3, 6.35,  4.5], // u = 0.25: climbs well above 5.4m & leads Sister by >1.7m before she starts running at 1.15s!
  [  7.4, 6.75,  1.6], // u = 0.50: soaring gracefully across the meadow & wooden bridge
  [ 20.5, 7.30, -3.8], // u = 0.75: deep into the sunlit valley
  [ 33.8, 8.25,-10.8], // u = 1.00: far woodland sky
  [ 45.0, 9.20,-17.5],
];

function catmullRom1D(p0, p1, p2, p3, f) {
  const f2 = f * f, f3 = f2 * f;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * f +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * f3
  );
}

export function evalPlaneSmooth(dtThrow) {
  const u = Math.min(1.28, dtThrow / 3.6);
  const segCount = PLANE_WAYPOINTS.length - 3;
  const scaled = Math.max(0, u * segCount);
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const f = scaled - idx;
  const p0 = PLANE_WAYPOINTS[idx], p1 = PLANE_WAYPOINTS[idx + 1], p2 = PLANE_WAYPOINTS[idx + 2], p3 = PLANE_WAYPOINTS[idx + 3];
  return [
    catmullRom1D(p0[0], p1[0], p2[0], p3[0], f),
    catmullRom1D(p0[1], p1[1], p2[1], p3[1], f),
    catmullRom1D(p0[2], p1[2], p2[2], p3[2], f),
  ];
}

export function getBeatAt(t) {
  for (const b of ACT1_BEATS) {
    if (t >= b.t0 && t <= b.t1) return b;
  }
  return ACT1_BEATS[ACT1_BEATS.length - 1];
}
