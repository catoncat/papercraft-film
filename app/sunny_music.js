// papercraft_film / sunny_music.js
// Cheerful, bright, organic acoustic soundtrack (122 BPM, G Major — Ghibli "Stroll" / Yoshi's Crafted World handmade acoustic feel).
// Uses physical Karplus-Strong plucked acoustic guitar/ukulele strings + natural-decay bright upright piano + warm wooden marimba,
// so it sounds genuinely sunny, buoyant, and acoustic (ZERO solemn church-organ drone AND ZERO cheap electronic sawtooth synth!).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSunnyRoomIR(ctx, { duration = 0.82, seed = 42 } = {}) {
  const sr = ctx.sampleRate, n = Math.ceil(duration * sr);
  const ir = ctx.createBuffer(2, n, sr);
  const aLp = 1 - Math.exp((-2 * Math.PI * 3600) / sr);
  for (let ch = 0; ch < 2; ch++) {
    const r = mulberry32((seed * 977 + ch * 3571) >>> 0);
    const d = ir.getChannelData(ch);
    let lp = 0, energy = 0;
    for (let i = Math.round(0.012 * sr); i < n; i++) {
      const t = i / sr;
      const env = Math.exp(-t / 0.22) * Math.min(1, t / 0.018);
      lp += aLp * ((r() * 2 - 1) - lp);
      d[i] = lp * env * 0.24;
      energy += d[i] * d[i];
    }
    const norm = energy > 0 ? 1 / Math.sqrt(energy) : 1;
    for (let i = 0; i < n; i++) d[i] *= norm;
  }
  return ir;
}

function panConnect(ctx, srcNode, dest, pan = 0) {
  if (typeof ctx.createStereoPanner !== 'function') { srcNode.connect(dest); return; }
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  srcNode.connect(p);
  p.connect(dest);
}

/**
 * Physical Karplus-Strong Acoustic Guitar / Ukulele String Synthesis!
 * Warm plucked nylon/steel string excitation + fractional-period waveguide + wooden body resonance.
 */
function synthAcousticPluck(midi, sr = 48000, dur = 1.15, { brightness = 0.62, seed = 11 } = {}) {
  const f0 = midiToHz(midi);
  const n = Math.max(1, Math.ceil(dur * sr));
  const out = new Float32Array(n);
  const r = mulberry32((seed * 4993 + Math.round(midi * 251)) >>> 0);

  const period = Math.max(4, sr / f0);
  const delayLen = Math.ceil(period) + 2;
  const frac = period - Math.floor(period);
  const pInt = Math.floor(period);
  const buf = new Float32Array(delayLen);

  // Pluck excitation: warm filtered noise + soft fundamental half-sine (finger-picked nylon warmth, zero harsh buzz)
  let lp = 0;
  const exCut = 1 - Math.exp((-2 * Math.PI * clamp(f0 * (3.2 + 3.5 * brightness), 900, 4800)) / sr);
  for (let i = 0; i < delayLen; i++) {
    const u = i / delayLen;
    const body = Math.sin(u * Math.PI * 2) * 0.42;
    lp += exCut * ((r() * 2 - 1) - lp);
    buf[i] = body + lp * 0.68;
  }

  // String loop damping: higher notes decay gently crisp, bass notes ring warm
  const loss = clamp(0.9965 - (midi - 48) * 0.00012, 0.989, 0.9975);
  const damp = clamp(0.32 + (1 - brightness) * 0.28, 0.22, 0.58);
  let wIdx = 0, prev = 0, peak = 1e-6;

  for (let i = 0; i < n; i++) {
    const rIdxA = (wIdx - pInt + delayLen) % delayLen;
    const rIdxB = (rIdxA - 1 + delayLen) % delayLen;
    const delayed = buf[rIdxA] * (1 - frac) + buf[rIdxB] * frac;
    const filtered = ((1 - damp) * delayed + damp * prev) * loss;
    prev = delayed;
    buf[wIdx] = filtered;
    wIdx = (wIdx + 1) % delayLen;
    out[i] = filtered;
    if (Math.abs(filtered) > peak) peak = Math.abs(filtered);
  }

  const tail0 = Math.floor(n * 0.82), tailN = Math.max(1, n - tail0);
  const norm = 0.9 / peak;
  for (let i = 0; i < n; i++) {
    let g = norm;
    if (i < 48) g *= i / 48;
    if (i >= tail0) { const u = 1 - (i - tail0) / tailN; g *= u * u; }
    out[i] *= g;
  }
  return out;
}

/**
 * Bright, Warm Upright Acoustic Piano (two-stage piano string decay + wooden hammer tap, never clipped/beepy!).
 */
function synthSunnyPiano(midi, sr = 48000, dur = 1.45, seed = 19) {
  const f0 = midiToHz(midi);
  const n = Math.max(1, Math.ceil(dur * sr));
  const out = new Float32Array(n);
  const r = mulberry32((seed * 7919 + Math.round(midi * 137)) >>> 0);
  const detunes = [0, 0.85, -0.78].map((c) => Math.pow(2, c / 1200));
  const maxH = Math.min(9, Math.floor((sr * 0.36) / f0));
  const osc = [];
  for (let s = 0; s < detunes.length; s++) {
    const sg = s === 0 ? 0.52 : 0.24;
    for (let h = 1; h <= maxH; h++) {
      const fh = f0 * detunes[s] * h * Math.sqrt(1 + 0.0002 * h * h);
      if (fh > sr * 0.42) continue;
      const amp = Math.pow(h, -1.52) * (h === 2 ? 0.92 : 1) * sg;
      // Fast initial hammer-bloom drop + singing wooden soundboard sustain
      const tauFast = Math.max(0.06, 0.22 / Math.pow(h, 0.65));
      const tauSlow = Math.max(0.16, 0.88 / Math.pow(h, 0.55));
      osc.push({
        w: (2 * Math.PI * fh) / sr,
        ph: r() * Math.PI * 2 + s * 0.9,
        eFast: amp * 0.62,
        dFast: Math.exp(-1 / (tauFast * sr)),
        eSlow: amp * 0.38,
        dSlow: Math.exp(-1 / (tauSlow * sr)),
      });
    }
  }

  // Soft wooden hammer tap (14 ms)
  const tapN = Math.min(n, Math.ceil(0.014 * sr));
  const tapDec = Math.exp(-1 / (0.0035 * sr));
  const aTap = 1 - Math.exp((-2 * Math.PI * clamp(f0 * 2.8, 400, 1800)) / sr);
  let tapEnv = 0.065, tapLp = 0;

  const lpHz = clamp(2600 + (midi - 55) * 55, 1900, 4400);
  const aLp = 1 - Math.exp((-2 * Math.PI * lpHz) / sr);
  const attN = Math.max(1, Math.round(0.005 * sr));
  const rel0 = Math.floor(n * 0.78), relN = Math.max(1, n - rel0);
  let lp = 0, peak = 1e-6;

  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < osc.length; j++) {
      const o = osc[j];
      sum += Math.sin(o.ph) * (o.eFast + o.eSlow);
      o.ph += o.w;
      o.eFast *= o.dFast;
      o.eSlow *= o.dSlow;
    }
    if (i < tapN) {
      tapLp += aTap * ((r() * 2 - 1) - tapLp);
      sum += tapLp * tapEnv;
      tapEnv *= tapDec;
    }
    lp += aLp * (sum - lp);
    let y = lp;
    if (i < attN) { const u = i / attN; y *= u * u * (3 - 2 * u); }
    if (i >= rel0) { const u = 1 - (i - rel0) / relN; y *= u * u; }
    out[i] = y;
    if (Math.abs(y) > peak) peak = Math.abs(y);
  }
  const norm = 0.9 / peak;
  for (let i = 0; i < n; i++) out[i] *= norm;
  return out;
}

/** Warm Rosewood Marimba / Toy Xylophone tap (organic wooden bounce: fundamental + 4th harmonic, short warm decay). */
function synthWoodMarimba(midi, sr = 48000, dur = 0.55) {
  const f0 = midiToHz(midi), n = Math.ceil(dur * sr), out = new Float32Array(n);
  const w1 = (2 * Math.PI * f0) / sr, w4 = (2 * Math.PI * f0 * 3.98) / sr;
  const d1 = Math.exp(-1 / (0.16 * sr)), d4 = Math.exp(-1 / (0.032 * sr));
  let p1 = 0, p4 = 0.3, e1 = 0.78, e4 = 0.22, peak = 1e-6;
  const attN = Math.max(1, Math.round(0.0025 * sr));
  for (let i = 0; i < n; i++) {
    let y = Math.sin(p1) * e1 + Math.sin(p4) * e4;
    p1 += w1; p4 += w4; e1 *= d1; e4 *= d4;
    if (i < attN) y *= i / attN;
    out[i] = y;
    if (Math.abs(y) > peak) peak = Math.abs(y);
  }
  const norm = 0.88 / peak;
  for (let i = 0; i < n; i++) out[i] *= norm;
  return out;
}

function playCached(ctx, dest, cache, key, builder, when, vel, pan, maxDur = null) {
  let ab = cache.get(key);
  if (!ab) {
    const pcm = builder();
    ab = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
    ab.getChannelData(0).set(pcm);
    cache.set(key, ab);
  }
  const t0 = Math.max(0, when);
  const src = ctx.createBufferSource();
  src.buffer = ab;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vel, t0);
  src.connect(g);
  panConnect(ctx, g, dest, pan);
  src.start(t0);
  if (maxDur && maxDur < ab.duration) {
    const rel = Math.min(0.18, maxDur * 0.45);
    g.gain.setValueAtTime(vel, t0 + maxDur - rel);
    g.gain.exponentialRampToValueAtTime(0.0004, t0 + maxDur);
    src.stop(t0 + maxDur + 0.03);
  }
}

// ---- Sunny 120-BPM Acoustic Stroll in G Major (1 beat = 0.50s, 1 bar = 2.00s, 7.2 bars = 14.4s) ----
const BPM = 120;
const BEAT = 60 / BPM; // 0.50s exact!

const BARS = [
  // Bar 0 (0.05..2.05s — Paper Airplane Launch! Sunny G6 skipping upward)
  {
    bass: [43, 50, 43, 50],
    uke: [59, 62, 67, 71],               // G Major open ukulele [B3, D4, G4, B4]
    mel: [[0.0, 67, 0.75, true], [0.5, 69, 0.55], [1.0, 71, 0.75, true], [1.5, 74, 0.55], [2.0, 76, 0.95, true], [3.0, 74, 0.70], [3.5, 71, 0.55]],
  },
  // Bar 1 (2.05..4.05s — Cadd9 -> D7, Meadow Run Opens into Wide Valley!)
  {
    bass: [48, 55, 50, 57],
    uke: [60, 64, 67, 74],               // Cadd9 [C4, E4, G4, D5]
    mel: [[0.0, 72, 0.75, true], [0.5, 74, 0.55], [1.0, 76, 0.75, true], [1.5, 79, 0.60], [2.0, 78, 0.85, true], [2.5, 76, 0.55], [3.0, 74, 0.85]],
  },
  // Bar 2 (4.05..6.05s — Sister Sprints Onto Wooden Arch Bridge! Joyful G -> Em7 -> C -> D)
  {
    bass: [43, 50, 47, 50],
    uke: [59, 62, 67, 74],
    mel: [[0.0, 71, 0.65], [0.5, 74, 0.55], [1.0, 76, 0.75, true], [1.5, 79, 0.60], [2.0, 81, 0.95, true], [3.0, 79, 0.75], [3.5, 76, 0.55]],
  },
  // Bar 3 (6.05..8.05s — Sister Turns & Waves Back to Brother! Warm Playful Cadd9 -> D6)
  {
    bass: [48, 55, 50, 54],
    uke: [60, 64, 69, 74],
    mel: [[0.0, 79, 0.80, true], [0.5, 76, 0.55], [1.0, 74, 0.75, true], [1.5, 72, 0.55], [2.0, 74, 0.90, true], [3.0, 76, 0.70], [3.5, 78, 0.55]],
  },
  // Bar 4 (8.05..10.05s — Brother Reaches Bridge & Waves Back! Sunny G6 Reunion!)
  {
    bass: [43, 50, 48, 55],
    uke: [59, 62, 67, 76],
    mel: [[0.0, 79, 0.85, true], [0.5, 74, 0.55], [1.0, 76, 0.75], [1.5, 79, 0.60, true], [2.0, 83, 0.95, true], [3.0, 81, 0.75], [3.5, 79, 0.55]],
  },
  // Bar 5 (10.05..12.05s — Both Jog Side-by-Side Down Right Bridge Ramp! Cadd9 -> D7)
  {
    bass: [48, 55, 50, 57],
    uke: [60, 64, 67, 74],
    mel: [[0.0, 76, 0.75, true], [0.5, 79, 0.55], [1.0, 81, 0.80, true], [1.5, 79, 0.55], [2.0, 78, 0.85, true], [2.5, 76, 0.55], [3.0, 74, 0.80]],
  },
  // Bar 6 & 7 (12.05..14.4s — Warm Sunny G6 Resolution)
  {
    bass: [43, 50, 48, 50],
    uke: [59, 62, 67, 74],
    mel: [[0.0, 79, 0.85, true], [0.5, 76, 0.55], [1.0, 74, 0.80, true], [1.5, 71, 0.55], [2.0, 74, 0.95, true], [3.0, 79, 1.15, true]],
  },
  {
    bass: [43, 50, 43, 43],
    uke: [59, 62, 67, 71],
    mel: [[0.0, 79, 1.25, true]],
  },
];

export async function renderSunnyScore(durationSec = 14.4, sampleRate = 48000, from = 0) {
  const start = Math.max(0, Number(from) || 0), total = start + Math.max(0.2, durationSec);
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sampleRate), sampleRate);

  const bus = ctx.createGain();
  const dryG = ctx.createGain(); dryG.gain.value = 0.88;
  const wetG = ctx.createGain(); wetG.gain.value = 0.16;
  const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = makeSunnyRoomIR(ctx);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, 0);
  master.gain.linearRampToValueAtTime(0.65, 0.08);
  master.gain.setValueAtTime(0.65, Math.max(0.1, total - 1.15));
  master.gain.linearRampToValueAtTime(0.0001, total);

  bus.connect(dryG); bus.connect(conv); conv.connect(wetG);
  dryG.connect(master); wetG.connect(master); master.connect(ctx.destination);

  const cache = new Map();
  const sr = ctx.sampleRate;
  let tBar = 0.05, bIdx = 0;

  while (tBar < total - 0.15) {
    const bar = BARS[bIdx % BARS.length];
    for (let beat = 0; beat < 4; beat++) {
      const wt = tBar + beat * BEAT;
      if (wt >= total - 0.08) break;

      // 1. Plucked Acoustic Bass on beats 0, 1, 2, 3 ("oom" warm root-fifth stroll!)
      const bMidi = bar.bass[beat % bar.bass.length];
      playCached(ctx, bus, cache, `bass|${bMidi}`, () => synthAcousticPluck(bMidi, sr, 0.65, { brightness: 0.42 }), wt, beat % 2 === 0 ? 0.28 : 0.21, -0.16, 0.48);

      // 2. Real Karplus-Strong Acoustic Ukulele/Guitar Off-Beat Strum on "&" (`beat + 0.5`) + gentle fingerpick arpeggio!
      const st = wt + 0.5 * BEAT;
      if (st < total - 0.08) {
        bar.uke.forEach((um, k) => {
          playCached(ctx, bus, cache, `uke|${um}`, () => synthAcousticPluck(um, sr, 0.72, { brightness: 0.76, seed: 21 + k }), st + k * 0.014, 0.135, -0.26 + k * 0.09, 0.42);
        });
      }
    }

    // 3. Natural-Decay Bright Upright Piano Melody + Warm Rosewood Marimba Accent (register C5-B5, warm & bright!)
    for (const [mb, mMidi, mDur = 0.70, marimba = false] of bar.mel) {
      const mt = tBar + mb * BEAT;
      if (mt >= total - 0.08) continue;
      playCached(ctx, bus, cache, `pno|${mMidi}`, () => synthSunnyPiano(mMidi, sr, 1.45), mt, 0.30, 0.14, mDur + 0.35);
      if (marimba) {
        playCached(ctx, bus, cache, `mar|${mMidi}`, () => synthWoodMarimba(mMidi, sr, 0.50), mt + 0.003, 0.11, 0.24);
      }
    }
    tBar += 4 * BEAT;
    bIdx++;
  }

  // Story-synced acoustic harp/ukulele upward strums (paper airplane launch, Sister's bridge wave, Brother's arrival!)
  const flourishes = [
    [0.75, [62, 67, 71, 74, 79, 83], 0.048, -0.08],
    [5.80, [64, 67, 72, 76, 79], 0.055, 0.20],
    [8.55, [62, 67, 71, 74, 79], 0.055, 0.05],
  ];
  for (const [ft, notes, step, pan] of flourishes) {
    notes.forEach((nm, k) => {
      if (ft + k * step < total - 0.08) {
        playCached(ctx, bus, cache, `fl|${nm}`, () => synthAcousticPluck(nm, sr, 1.1, { brightness: 0.85, seed: 55 + k }), ft + k * step, 0.16, pan);
      }
    });
  }

  const full = await ctx.startRendering();
  if (start <= 0) return full;
  const n0 = Math.min(full.length - 1, Math.round(start * sampleRate)), n = full.length - n0;
  const out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate });
  for (let ch = 0; ch < 2; ch++) out.getChannelData(ch).set(full.getChannelData(ch).subarray(n0));
  return out;
}
