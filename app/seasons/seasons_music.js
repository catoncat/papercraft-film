// papercraft_film / seasons / seasons_music.js
// Real Acoustic Grand Piano Score (`Heartwarming` in F# Major) + Narrative Foley:
//   1. Tactile cardstock page-turns & pop-up flaps (`synthFlap` from `paper-sound.js`)
//   2. Summer pink-conch ocean surf whisper (`t = 9.85s .. 14.35s`)
//   3. Winter treetop star-ignition F#-Major crystal wind-chimes (`t = 31.40s`)
import { midiToHz, makeHallIR, scheduleWarmBell } from 'papercraft/lib/paper-music.js';
import { FLAP_PRESETS, flapParams, synthFlap, Biquad, noiseGen } from 'papercraft/lib/paper-sound.js';
import { FILM_CONFIG } from './film_config.js';

export const SCORE_DURATION = FILM_CONFIG.audio.durationSec;
const PIANO_URL = FILM_CONFIG.audio.pianoUrl;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

let _pianoRawCache = null;
const _decodedByRate = new Map();

async function getDecodedPianoBuffer(sr) {
  if (_decodedByRate.has(sr)) return _decodedByRate.get(sr);
  if (!_pianoRawCache) {
    _pianoRawCache = fetch(PIANO_URL, { cache: 'force-cache' }).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${PIANO_URL}: ${r.status}`);
      return r.arrayBuffer();
    });
  }
  const raw = await _pianoRawCache;
  const decodeCtx = new OfflineAudioContext(2, 1, sr);
  const decoded = await decodeCtx.decodeAudioData(raw.slice(0));
  _decodedByRate.set(sr, decoded);
  return decoded;
}

function toPan(ctx, node, dest, pan = 0) {
  if (typeof ctx.createStereoPanner !== 'function') { node.connect(dest); return; }
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  node.connect(p);
  p.connect(dest);
}

// Soft airy paper-scroll breeze rustle during horizontal panorama glides
function scheduleBookPageTurn(ctx, dest, whenGlobal, startSec, renderEnd, seedBase = 100) {
  const events = [
    { dt: -0.26, size: 0.55, up: false, pan: -0.22, gain: 0.17, seed: seedBase + 1 },
    { dt:  0.02, size: 0.68, up: true,  pan:  0.05, gain: 0.22, seed: seedBase + 2 },
    { dt:  0.26, size: 0.48, up: true,  pan:  0.25, gain: 0.15, seed: seedBase + 3 },
  ];
  const sr = ctx.sampleRate;
  for (const ev of events) {
    const gt = whenGlobal + ev.dt;
    if (gt < startSec || gt >= renderEnd - 0.03) continue;
    const P = flapParams({ size: ev.size, up: ev.up, seed: ev.seed }, FLAP_PRESETS.warm);
    const pcm = synthFlap({ size: ev.size, up: ev.up, pitch: P.pitch * 0.92, dur: P.dur * 1.18, seed: P.synthSeed, air: 0.18, sr }, FLAP_PRESETS.warm);
    const ab = ctx.createBuffer(1, pcm.length, sr);
    ab.getChannelData(0).set(pcm);
    const src = ctx.createBufferSource();
    src.buffer = ab;
    const g = ctx.createGain();
    g.gain.setValueAtTime(P.level * ev.gain, gt - startSec);
    src.connect(g);
    toPan(ctx, g, dest, ev.pan);
    src.start(gt - startSec);
  }
}

// Gentle ocean tide sigh heard inside the pastel-pink conch shell (Summer B2–B3: global 9.80..14.40s)
function scheduleConchOceanSigh(ctx, dest, startSec, renderEnd) {
  const g0 = 9.75, g1 = 14.45;
  const ov0 = Math.max(g0, startSec), ov1 = Math.min(g1, renderEnd - 0.02);
  if (ov1 - ov0 < 0.25) return;
  const sr = ctx.sampleRate;
  const len = Math.ceil((ov1 - ov0) * sr);
  const ab = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const out = ab.getChannelData(ch);
    const nz = noiseGen(7021 + ch * 97);
    const lp1 = new Biquad('lp', 520, 0.72, sr);
    const lp2 = new Biquad('lp', 880, 0.65, sr);
    const hp = new Biquad('hp', 135, 0.70, sr);
    let pink = 0;
    for (let i = 0; i < len; i++) {
      const gt = ov0 + i / sr;
      const u = (gt - g0) / (g1 - g0);
      const env = smooth(u / 0.22) * smooth((1 - u) / 0.26);
      // Two gentle breathing wave crests matching Sister listening -> Brother listening
      const wave = 0.56 + 0.44 * Math.sin(((gt - g0) / 2.25) * Math.PI * 2 - 0.8 + ch * 0.35);
      const w = nz();
      pink = 0.965 * pink + 0.035 * w;
      const shaped = hp.run(lp2.run(lp1.run(pink * 2.4 + w * 0.22)));
      out[i] = shaped * env * wave * 0.052;
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = ab;
  src.connect(dest);
  src.start(ov0 - startSec);
}

// Crystalline F#-Major wind-chime & celesta sparkle when paper plane ignites the Christmas tree star (global 31.40s)
function synthCrystalChime(midi, sr, dur = 1.95) {
  const f0 = midiToHz(midi), n = Math.max(1, Math.ceil(dur * sr)), out = new Float32Array(n);
  const partials = [[1.0, 1.0, 0.62], [2.0, 0.32, 0.34], [3.01, 0.14, 0.18], [4.18, 0.06, 0.08]];
  const st = partials.filter(([m]) => f0 * m < sr * 0.44).map(([m, a, tau], k) => ({
    w: (2 * Math.PI * f0 * m) / sr, ph: k * 0.5, env: a, dec: Math.exp(-1 / (tau * sr)),
  }));
  const att = Math.max(1, Math.round(0.003 * sr));
  let peak = 1e-6;
  for (let i = 0; i < n; i++) {
    let y = 0;
    for (const s of st) { y += Math.sin(s.ph) * s.env; s.ph += s.w; s.env *= s.dec; }
    if (i < att) y *= smooth(i / att);
    out[i] = y;
    if (Math.abs(y) > peak) peak = Math.abs(y);
  }
  const sc = 0.82 / peak;
  for (let i = 0; i < n; i++) out[i] *= sc;
  return out;
}

function scheduleStarIgnitionChimes(ctx, fxBus, startSec, renderEnd) {
  const tHit = 31.40;
  // Tuned strictly to F# Major (F#6=90, A#6=94, C#7=97, F#7=102, G#6=92) matching Heartwarming.mp3!
  const notes = [
    [0.00, 90, 0.070, -0.22],
    [0.06, 94, 0.066, -0.06],
    [0.13, 97, 0.064,  0.10],
    [0.21, 102, 0.072, 0.24],
    [0.31, 97, 0.045, -0.14],
    [0.42, 102, 0.052, 0.16],
  ];
  const sr = ctx.sampleRate;
  for (const [dt, midi, vel, pan] of notes) {
    const gt = tHit + dt;
    if (gt < startSec || gt >= renderEnd - 0.04) continue;
    const pcm = synthCrystalChime(midi, sr, 2.1);
    const ab = ctx.createBuffer(1, pcm.length, sr);
    ab.getChannelData(0).set(pcm);
    const src = ctx.createBufferSource();
    src.buffer = ab;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, gt - startSec);
    src.connect(g);
    toPan(ctx, g, fxBus, pan);
    src.start(gt - startSec);
  }
  if (tHit >= startSec && tHit < renderEnd - 0.1) {
    scheduleWarmBell(ctx, fxBus, 78, tHit - startSec, { vel: 0.048, pan: -0.08, dur: 2.8 });
    scheduleWarmBell(ctx, fxBus, 90, tHit - startSec + 0.08, { vel: 0.038, pan: 0.12, dur: 2.5 });
  }
}

export async function renderFourSeasonsScore(durationSec = SCORE_DURATION, sampleRate = 48000, fromSec = 0) {
  const sr = Math.max(8000, Math.round(Number(sampleRate) || 48000));
  const rawDur = Number(durationSec);
  if (!Number.isFinite(rawDur) || rawDur <= 0) {
    return new AudioBuffer({ numberOfChannels: 2, length: 1, sampleRate: sr });
  }
  const targetLen = Math.max(1, Math.round(rawDur * sr));
  const start = Math.max(0, Number.isFinite(Number(fromSec)) ? Number(fromSec) : 0);
  if (start >= SCORE_DURATION) {
    return new AudioBuffer({ numberOfChannels: 2, length: targetLen, sampleRate: sr });
  }

  const pianoBuf = await getDecodedPianoBuffer(sr);
  const renderEnd = Math.min(SCORE_DURATION, start + rawDur);
  const segLen = Math.max(1, Math.ceil((renderEnd - start) * sr));
  const ctx = new OfflineAudioContext(2, segLen, sr);

  // 1. Warm Acoustic Grand Piano Bed
  const pianoSrc = ctx.createBufferSource();
  pianoSrc.buffer = pianoBuf;
  const pianoGain = ctx.createGain();
  pianoGain.gain.setValueAtTime(0.90, 0);
  // Subtle duck (-1.5 dB) during Summer conch tide whisper so ocean sigh breathes clearly
  if (start < 14.3 && renderEnd > 9.9) {
    const d0 = Math.max(0, 9.85 - start), d1 = Math.max(d0 + 0.1, Math.min(renderEnd - start, 14.30 - start));
    pianoGain.gain.setValueAtTime(0.90, d0);
    pianoGain.gain.linearRampToValueAtTime(0.76, Math.min(d1, d0 + 0.6));
    pianoGain.gain.setValueAtTime(0.76, Math.max(d0, d1 - 0.6));
    pianoGain.gain.linearRampToValueAtTime(0.90, d1);
  }
  pianoSrc.connect(pianoGain);
  pianoGain.connect(ctx.destination);
  const maxAvail = Math.max(0, pianoBuf.duration - start);
  if (maxAvail > 0.01) {
    pianoSrc.start(0, start, Math.min(renderEnd - start, maxAvail));
  }

  // 2. Foley & Reverb Send Bus
  const foleyDry = ctx.createGain(); foleyDry.gain.value = 0.88;
  const foleyWet = ctx.createGain(); foleyWet.gain.value = 0.28;
  const hall = ctx.createConvolver();
  hall.normalize = false;
  hall.buffer = makeHallIR(ctx, { duration: 1.75, seed: 31, lpHz: 3100 });
  const fxBus = ctx.createGain();
  fxBus.connect(foleyDry); fxBus.connect(hall); hall.connect(foleyWet);
  foleyDry.connect(ctx.destination); foleyWet.connect(ctx.destination);

  // Paper-plane flick whisper on Spring Moon Bridge (`1.15s`) + 3 gentle scroll-breeze rustles (`7.25s, 16.75s, 25.85s`)
  if (1.15 >= start && 1.15 < renderEnd - 0.04) {
    const P = flapParams({ size: 0.28, up: true, seed: 42 }, FLAP_PRESETS.soft);
    const pcm = synthFlap({ size: 0.28, up: true, pitch: 0.88, dur: 0.12, seed: P.synthSeed, air: 0.1, sr }, FLAP_PRESETS.soft);
    const ab = ctx.createBuffer(1, pcm.length, sr);
    ab.getChannelData(0).set(pcm);
    const s = ctx.createBufferSource(); s.buffer = ab;
    const g = ctx.createGain(); g.gain.value = 0.065;
    s.connect(g); toPan(ctx, g, foleyDry, 0.12); s.start(1.15 - start);
  }
  scheduleBookPageTurn(ctx, foleyDry, 7.25, start, renderEnd, 110);
  scheduleBookPageTurn(ctx, foleyDry, 16.75, start, renderEnd, 220);
  scheduleBookPageTurn(ctx, foleyDry, 25.85, start, renderEnd, 330);

  // Summer pink-conch ocean tide whisper & Winter F#-Major star-ignition chimes
  scheduleConchOceanSigh(ctx, fxBus, start, renderEnd);
  scheduleStarIgnitionChimes(ctx, fxBus, start, renderEnd);

  const rendered = await ctx.startRendering();
  const out = new AudioBuffer({ numberOfChannels: 2, length: targetLen, sampleRate: sr });
  const copyLen = Math.min(targetLen, rendered.length);
  const fadeInN = Math.min(Math.floor(copyLen * 0.2), Math.round((start > 0 ? 0.035 : 0.020) * sr));
  const isFullEnd = renderEnd >= SCORE_DURATION - 0.10;
  const fadeOutN = isFullEnd
    ? Math.min(copyLen, Math.round(0.025 * sr))
    : Math.min(Math.floor(copyLen * 0.25), Math.round(0.160 * sr));

  let peak = 0;
  for (let ch = 0; ch < 2; ch++) {
    const src = rendered.getChannelData(ch);
    const dst = out.getChannelData(ch);
    if (copyLen > 0) dst.set(src.subarray(0, copyLen));
    for (let i = 0; i < fadeInN; i++) dst[i] *= smooth(i / fadeInN);
    for (let k = 0; k < fadeOutN; k++) {
      const idx = copyLen - 1 - k;
      if (idx >= 0) dst[idx] *= smooth(k / fadeOutN);
    }
    for (let i = 0; i < targetLen; i++) {
      const a = Math.abs(dst[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak > 0.94) {
    const sc = 0.94 / peak;
    for (let ch = 0; ch < 2; ch++) {
      const dst = out.getChannelData(ch);
      for (let i = 0; i < targetLen; i++) dst[i] *= sc;
    }
  }
  return out;
}
