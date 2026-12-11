// papercraft_film / play / play_audio.js
// Mobile-Safe Web Audio Engine: Looping Acoustic Piano, F#-Major Crystal Chimes, Holdable Conch Ocean Surf & Wind-Up Music Box.
import { midiToHz } from 'papercraft/lib/paper-music.js';
import { FLAP_PRESETS, flapParams, synthFlap, Biquad, noiseGen } from 'papercraft/lib/paper-sound.js';
import { FILM_CONFIG } from '../seasons/film_config.js';

export const F_SHARP_PENTATONIC = [78, 80, 82, 85, 87, 90, 94, 97, 102];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

// Bake a sample-accurate equal-power crossfaded loop buffer so BGM plays cleanly from bar 1
// and loops forever without end-of-track silence or re-attack seam clicks.
function buildSeamlessBgmBuffer(ctx, rawBuf, targetFadeSec = 3.6) {
  const sr = rawBuf.sampleRate;
  const chCount = rawBuf.numberOfChannels;
  const total = rawBuf.length;
  if (total < sr * 8) return { buffer: rawBuf, loopStart: 0 };

  const ch0 = rawBuf.getChannelData(0);
  const ch1 = chCount > 1 ? rawBuf.getChannelData(1) : ch0;
  const win = Math.max(1, Math.round(0.05 * sr));
  const winRms = (start) => {
    let sum = 0;
    const end = Math.min(total, start + win);
    for (let i = start; i < end; i++) {
      const m = 0.5 * (Math.abs(ch0[i]) + Math.abs(ch1[i]));
      sum += m * m;
    }
    return Math.sqrt(sum / Math.max(1, end - start));
  };

  let headIdx = 0;
  for (let i = 0; i + win < total; i += win) {
    if (winRms(i) > 0.008) { headIdx = Math.max(0, i - Math.round(0.025 * sr)); break; }
  }
  let tailIdx = total;
  for (let i = total - win; i > headIdx + sr * 8; i -= win) {
    if (winRms(i) > 0.015) { tailIdx = Math.min(total, i + win + Math.round(0.14 * sr)); break; }
  }

  const len = tailIdx - headIdx;
  const fadeN = Math.min(Math.round(targetFadeSec * sr), Math.floor(len * 0.25));
  if (fadeN < sr * 0.5) return { buffer: rawBuf, loopStart: 0 };

  const out = ctx.createBuffer(chCount, len, sr);
  for (let c = 0; c < chCount; c++) {
    const src = rawBuf.getChannelData(c);
    const dst = out.getChannelData(c);
    const bodyEnd = len - fadeN;
    for (let i = 0; i < bodyEnd; i++) dst[i] = src[headIdx + i];
    for (let i = 0; i < fadeN; i++) {
      const u = i / fadeN;
      const fo = Math.cos(u * Math.PI * 0.5);
      const fi = Math.sin(u * Math.PI * 0.5);
      dst[bodyEnd + i] = src[tailIdx - fadeN + i] * fo + src[headIdx + i] * fi;
    }
  }
  return { buffer: out, loopStart: fadeN / sr };
}

function buildCrystalBuffer(ctx, midi, dur = 1.65) {
  const sr = ctx.sampleRate;
  const f0 = midiToHz(midi);
  const n = Math.max(1, Math.ceil(dur * sr));
  const ab = ctx.createBuffer(1, n, sr);
  const out = ab.getChannelData(0);
  const partials = [[1.0, 1.0, 0.58], [2.0, 0.34, 0.32], [3.01, 0.14, 0.16], [4.18, 0.06, 0.07]];
  const st = partials.filter(([m]) => f0 * m < sr * 0.44).map(([m, a, tau], k) => ({
    w: (2 * Math.PI * f0 * m) / sr, ph: k * 0.45, env: a, dec: Math.exp(-1 / (tau * sr)),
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
  const sc = 0.85 / peak;
  for (let i = 0; i < n; i++) out[i] *= sc;
  return ab;
}

function buildOceanLoopBuffer(ctx, dur = 5.2) {
  const sr = ctx.sampleRate;
  const len = Math.ceil(dur * sr);
  const ab = ctx.createBuffer(2, len, sr);
  let peak = 1e-5;
  for (let ch = 0; ch < 2; ch++) {
    const out = ab.getChannelData(ch);
    const nz = noiseGen(7041 + ch * 113);
    const lp1 = new Biquad('lp', 740, 0.68, sr);
    const lp2 = new Biquad('lp', 1320, 0.62, sr);
    const hp = new Biquad('hp', 95, 0.70, sr);
    let pink = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const swell = 0.56 + 0.44 * Math.sin(u * Math.PI * 2 - 0.5 + ch * 0.48);
      const foam = 0.78 + 0.22 * Math.sin(u * Math.PI * 4 + 0.7 - ch * 0.6);
      const w = nz();
      pink = 0.962 * pink + 0.038 * w;
      const y = hp.run(lp2.run(lp1.run(pink * 2.6 + w * 0.30))) * swell * foam;
      out[i] = y;
      if (Math.abs(y) > peak) peak = Math.abs(y);
    }
  }
  const norm = 0.88 / peak;
  for (let ch = 0; ch < 2; ch++) {
    const out = ab.getChannelData(ch);
    for (let i = 0; i < len; i++) out[i] *= norm;
  }
  return ab;
}

export function createPlayAudio() {
  let ctx = null, master = null, muted = false;
  let bgmStarted = false, bgmSource = null, bgmGain = null, bgmBuffer = null, bgmLoopStart = 0, bgmLoading = false, bgmRawPromise = null;
  const chimeCache = new Map();
  let oceanCache = null;
  let conchNode = null, conchGain = null;

  const preloadBgm = () => {
    if (!bgmRawPromise) {
      bgmRawPromise = fetch(FILM_CONFIG.audio.pianoUrl, { cache: 'force-cache' })
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null);
    }
    return bgmRawPromise;
  };

  const ensureCtx = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.88;
    master.connect(ctx.destination);
    return ctx;
  };

  const connectPanned = (node, pan = 0, gainVal = 1.0, delay = 0) => {
    if (!ctx || !master) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, ctx.currentTime + delay);
    node.connect(g);
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p); p.connect(master);
    } else g.connect(master);
  };

  const startBgm = async () => {
    if (bgmStarted || bgmLoading || !ctx) return;
    bgmLoading = true;
    try {
      if (!bgmBuffer) {
        const raw = await preloadBgm();
        if (!raw) return;
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        const seamless = buildSeamlessBgmBuffer(ctx, decoded, 3.6);
        bgmBuffer = seamless.buffer;
        bgmLoopStart = seamless.loopStart;
      }
      if (!bgmStarted && ctx && master) {
        bgmSource = ctx.createBufferSource();
        bgmSource.buffer = bgmBuffer;
        bgmSource.loop = true;
        bgmSource.loopStart = bgmLoopStart;
        bgmSource.loopEnd = bgmBuffer.duration;
        bgmGain = ctx.createGain();
        bgmGain.gain.setValueAtTime(0.001, ctx.currentTime);
        bgmGain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.85);
        bgmSource.connect(bgmGain); bgmGain.connect(master);
        bgmSource.start(0, 0);
        bgmStarted = true;
      }
    } catch { /* ignore headless/offline decode */ } finally { bgmLoading = false; }
  };

  const unlock = () => {
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    startBgm();
  };

  const setMuted = (next) => {
    muted = !!next;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.88, ctx.currentTime, 0.03);
    return muted;
  };

  const playFlap = ({ size = 0.55, up = true, gain = 0.34, pan = 0, seed = 42, air = 0.22 } = {}) => {
    if (muted || !ctx || ctx.state !== 'running') return;
    const sr = ctx.sampleRate;
    const P = flapParams({ size, up, seed }, FLAP_PRESETS.warm);
    const pcm = synthFlap({ size, up, pitch: P.pitch, dur: P.dur, seed: P.synthSeed, air, sr }, FLAP_PRESETS.warm);
    const ab = ctx.createBuffer(1, pcm.length, sr);
    ab.getChannelData(0).set(pcm);
    const src = ctx.createBufferSource(); src.buffer = ab;
    connectPanned(src, pan, P.level * gain);
    src.start();
  };

  const playChime = (midi, { gain = 0.22, pan = 0, delay = 0 } = {}) => {
    if (muted || !ctx || ctx.state !== 'running') return;
    let ab = chimeCache.get(midi);
    if (!ab) { ab = buildCrystalBuffer(ctx, midi, 1.6); chimeCache.set(midi, ab); }
    const src = ctx.createBufferSource(); src.buffer = ab;
    connectPanned(src, pan, gain, delay);
    src.start(ctx.currentTime + delay);
  };

  // Continuous Hold-to-Listen Conch Ocean Surf (normalized rich surf + gentle BGM ducking for close-to-ear immersion!)
  const startConchHold = () => {
    if (muted || !ctx || ctx.state !== 'running' || conchNode) return;
    if (!oceanCache) oceanCache = buildOceanLoopBuffer(ctx, 5.2);
    const src = ctx.createBufferSource();
    src.buffer = oceanCache; src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(1.18, ctx.currentTime + 0.45);
    src.connect(g); g.connect(master);
    src.start();
    conchNode = src; conchGain = g;
    if (bgmGain) {
      bgmGain.gain.cancelScheduledValues(ctx.currentTime);
      bgmGain.gain.setTargetAtTime(0.10, ctx.currentTime, 0.22);
    }
  };

  const stopConchHold = () => {
    if (bgmGain && ctx) {
      bgmGain.gain.cancelScheduledValues(ctx.currentTime);
      bgmGain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.28);
    }
    if (!conchNode || !conchGain || !ctx) return;
    const node = conchNode, g = conchGain;
    conchNode = null; conchGain = null;
    try {
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setValueAtTime(Math.max(0.001, g.gain.value), ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      node.stop(ctx.currentTime + 0.58);
    } catch { /* ignore */ }
  };

  const playConchBurst = (gain = 0.88) => {
    if (muted || !ctx || ctx.state !== 'running') return;
    if (!oceanCache) oceanCache = buildOceanLoopBuffer(ctx, 5.2);
    const src = ctx.createBufferSource(); src.buffer = oceanCache;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.28);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.6);
    src.connect(g); g.connect(master);
    src.start(); src.stop(ctx.currentTime + 2.7);
  };

  const playLaunchSnap = () => {
    playFlap({ size: 0.72, up: true, gain: 0.44, air: 0.34, seed: 108 });
    playChime(85, { gain: 0.14, delay: 0.04 });
    playChime(90, { gain: 0.16, delay: 0.10 });
  };

  const playRingChime = (idx) => {
    const midi = F_SHARP_PENTATONIC[idx % F_SHARP_PENTATONIC.length];
    playChime(midi, { gain: 0.24, pan: ((idx % 5) - 2) * 0.12 });
    playChime(midi + 12 <= 108 ? midi + 12 : midi, { gain: 0.09, delay: 0.05 });
  };

  const playBarrelRoll = () => {
    playFlap({ size: 0.80, up: true, gain: 0.42, air: 0.48, seed: 303 });
    playChime(87, { gain: 0.15, pan: -0.25, delay: 0.02 });
    playChime(94, { gain: 0.16, pan: 0.25, delay: 0.09 });
  };

  const playShipBell = () => {
    playChime(94, { gain: 0.20, pan: -0.1 });
    playChime(102, { gain: 0.16, pan: 0.1, delay: 0.12 });
  };

  const playWhaleSplash = () => {
    playConchBurst(0.50);
    playChime(78, { gain: 0.18, pan: -0.2, delay: 0.08 });
    playChime(85, { gain: 0.16, pan: 0.15, delay: 0.20 });
  };

  const playFlameWhoosh = () => {
    playFlap({ size: 0.86, up: false, gain: 0.38, air: 0.56, seed: 511 });
    playChime(82, { gain: 0.12, delay: 0.08 });
  };

  const playWindGust = () => playFlap({ size: 0.90, up: true, gain: 0.32, air: 0.62, seed: 615 });

  const playGearClick = () => playFlap({ size: 0.28, up: false, gain: 0.26, air: 0.08, seed: 912 });

  const playStarFinale = () => {
    const seq = [
      [0.00, 90, 0.24, -0.24], [0.07, 94, 0.22, -0.08], [0.14, 97, 0.22, 0.08],
      [0.22, 102, 0.26, 0.24], [0.34, 97, 0.18, -0.14], [0.46, 102, 0.22, 0.16],
    ];
    for (const [dt, midi, gain, pan] of seq) playChime(midi, { gain, pan, delay: dt });
  };

  const resumeIfNeeded = () => {
    if (!ctx) return;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopConchHold();
      } else {
        resumeIfNeeded();
      }
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', resumeIfNeeded);
    window.addEventListener('pointerdown', resumeIfNeeded, { passive: true });
  }

  return {
    unlock, preloadBgm, isMuted: () => muted, setMuted, toggleMute: () => setMuted(!muted),
    playFlap, playLaunchSnap, playRingChime, playBarrelRoll, playShipBell,
    playWhaleSplash, playFlameWhoosh, playWindGust, playGearClick,
    startConchHold, stopConchHold, playConchOcean: playConchBurst,
    playStarFinale, playMusicBoxNote: (midi, pan = 0) => playChime(midi, { gain: 0.26, pan }),
  };
}
