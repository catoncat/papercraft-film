// papercraft_film / seasons / seasons_hud.js
// Unified 5-Mode 4-Season Workbench HUD (`[四季连播]·[春]·[夏]·[秋]·[冬]`, Scrubber, Poem/Cam/Music/Speed Controls).
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const POEM_CYCLE = [
  { mode: 'sky', label: '诗句: 开' },
  { mode: 'off', label: '诗句: 关' },
];

export function mountSeasonsHUD({
  activeMode = 'all',
  modes = [],
  enabledActs = {},
  duration = 7.00,
  beats = [],
  getBeat,
  poemCtrl,
  evalShotCam,
  setFreeCamOverride,
  getActorsTelemetry,
  formatTelemetry,
  renderScore = null,
  onSwitchMode,
}) {
  if (new URLSearchParams(location.search).has('capture')) {
    const stub = { seekTo: () => {}, setPlaying: () => {}, setTimeline: () => {}, getTelemetry: getActorsTelemetry };
    window.__studio = stub;
    return stub;
  }

  let curMode = activeMode;
  let curDuration = duration;
  let curBeats = beats;
  let playing = true;
  let speedRate = 1.0;
  let freeMode = false;
  let poemIdx = 0;
  let freeCam = { target: [0, 3.0, 1.5], azim: 0.02, pitchDeg: 17.5, dist: 32.0 };

  const root = document.createElement('div');
  root.id = 'director-studio-hud';
  root.innerHTML = `
    <style>
      #director-studio-hud { font: 12.5px/1.35 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; color: #f6efe0; user-select: none; }
      .hud-card { background: rgba(28, 22, 16, 0.80); backdrop-filter: blur(10px); border: 1px solid rgba(255, 238, 205, 0.20); border-radius: 10px; box-shadow: 0 6px 20px rgba(0,0,0,0.28); }
      #hud-top-left { position: fixed; top: 12px; left: 12px; z-index: 30; padding: 8px 11px; width: 315px; max-width: 315px; pointer-events: auto; }
      #hud-top-left > div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #hud-top-right { position: fixed; top: 12px; right: 12px; z-index: 30; padding: 9px 12px; display: flex; flex-direction: column; gap: 7px; pointer-events: auto; }
      #hud-bottom { position: fixed; left: 14px; right: 14px; bottom: 12px; z-index: 30; padding: 9px 14px 11px; pointer-events: auto; }
      .hud-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .hud-label { color: #cbbba0; font-size: 11.5px; margin-right: 2px; }
      .hud-btn { background: rgba(255, 244, 222, 0.11); color: #f7efe0; border: 1px solid rgba(255, 238, 205, 0.24); border-radius: 6px; padding: 4px 9px; font-size: 12px; cursor: pointer; transition: background 0.12s; }
      .hud-btn:hover { background: rgba(255, 244, 222, 0.22); }
      .hud-btn.active { background: #e5a93c; color: #23160a; border-color: #ffd27d; font-weight: 600; }
      .hud-btn.unmounted { opacity: 0.56; border-style: dashed; }
      .hud-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: #ffe3a8; }
      #hud-beats { display: flex; width: 100%; height: 18px; border-radius: 5px; overflow: hidden; margin-bottom: 5px; border: 1px solid rgba(255,255,255,0.14); }
      .beat-seg { display: flex; align-items: center; justify-content: center; font-size: 10.5px; color: rgba(255,248,232,0.88); border-right: 1px solid rgba(0,0,0,0.35); cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: rgba(255, 235, 195, 0.10); }
      .beat-seg.trans { background: rgba(130, 196, 108, 0.26); color: #eaffdc; font-weight: 600; }
      .beat-seg.current { background: rgba(229, 169, 60, 0.48); color: #fff; font-weight: 600; }
      #hud-scrubber { width: 100%; accent-color: #e5a93c; cursor: pointer; margin: 2px 0 6px; height: 6px; }
      #toast-msg { position: fixed; top: 56px; left: 50%; transform: translateX(-50%); z-index: 40; background: rgba(32, 24, 15, 0.92); color: #ffe59e; border: 1px solid #e5a93c; padding: 6px 14px; border-radius: 999px; font-size: 12.5px; display: none; }
    </style>
    <div id="toast-msg"></div>
    <div id="hud-top-left" class="hud-card">
      <div style="font-weight:600; color:#ffd782; margin-bottom:4px;" id="st-beat">四季星愿</div>
      <div class="hud-mono" id="st-sis">-</div>
      <div class="hud-mono" id="st-bro">-</div>
      <div class="hud-mono" id="st-env" style="color:#c8d8b4;">-</div>
      <div class="hud-mono" id="st-cam" style="color:#b8cde0; margin-top:2px;">-</div>
    </div>
    <div id="hud-top-right" class="hud-card">
      <div class="hud-row" id="season-tabs">
        <span class="hud-label">幕次:</span>
        ${modes.map((m) => {
          const isReady = m.key === 'all' || enabledActs[m.key] === true;
          return `<button class="hud-btn${m.key === curMode ? ' active' : ''}${isReady ? '' : ' unmounted'}" data-season="${m.key}" title="${isReady ? m.label : '施工中（暂未挂载）'}">${m.label}</button>`;
        }).join('')}
      </div>
      <div class="hud-row">
        <button class="hud-btn active" id="btn-poem">${POEM_CYCLE[0].label}</button>
        <button class="hud-btn" id="btn-cam">🎬 电影机位</button>
        <button class="hud-btn" id="btn-music">♪ 配乐</button>
      </div>
    </div>
    <div id="hud-bottom" class="hud-card">
      <div id="hud-beats"></div>
      <input id="hud-scrubber" type="range" min="0" max="${curDuration}" step="0.01" value="0">
      <div class="hud-row" style="justify-content: space-between;">
        <div class="hud-row">
          <button class="hud-btn" id="btn-play" style="min-width:68px; font-weight:600;">⏸ 暂停</button>
          <button class="hud-btn" id="btn-prev" title="后退 0.05s">◀ -0.05s</button>
          <button class="hud-btn" id="btn-next" title="前进 0.05s">+0.05s ▶</button>
          <button class="hud-btn" id="btn-restart" title="回到 0.00s">⏮ 重头</button>
          <span class="hud-mono" id="st-time" style="margin-left:6px; font-size:13px;">00.00s / ${curDuration.toFixed(2)}s</span>
        </div>
        <div class="hud-row">
          <span class="hud-label">倍速:</span>
          <button class="hud-btn" data-spd="0.25">0.25x</button>
          <button class="hud-btn" data-spd="0.5">0.5x</button>
          <button class="hud-btn active" data-spd="1">1.0x</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);
  document.getElementById('seasons-loading')?.remove();

  const toastEl = root.querySelector('#toast-msg');
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toast._tid);
    toast._tid = setTimeout(() => { toastEl.style.display = 'none'; }, 2400);
  };

  const beatsBar = root.querySelector('#hud-beats');
  const scrubEl = root.querySelector('#hud-scrubber');
  const btnPlay = root.querySelector('#btn-play');
  const btnPoem = root.querySelector('#btn-poem');
  const btnCam = root.querySelector('#btn-cam');
  const btnMusic = root.querySelector('#btn-music');
  const getHook = () => window.__papercraft;

  const renderBeats = () => {
    beatsBar.innerHTML = '';
    for (const b of curBeats) {
      const d = document.createElement('div');
      d.className = `beat-seg${b.isTransition ? ' trans' : ''}`;
      d.dataset.bid = b.id;
      d.style.width = `${((b.t1 - b.t0) / Math.max(0.1, curDuration)) * 100}%`;
      d.textContent = `${b.id} ${b.title || b.label || ''}`;
      d.title = `${b.title || b.label || ''} (${b.t0.toFixed(1)}–${b.t1.toFixed(1)}s)`;
      d.addEventListener('click', () => { setPlaying(false); seekTo(b.t0 + 0.05); });
      beatsBar.appendChild(d);
    }
  };
  renderBeats();

  const syncFreeOverride = () => {
    if (!freeMode) { setFreeCamOverride(null); return; }
    const pos = polarCameraPos({ target: freeCam.target, azim: freeCam.azim, pitchDeg: freeCam.pitchDeg, dist: freeCam.dist, time: 0, drift: 0 });
    setFreeCamOverride({ tgt: freeCam.target, yaw: freeCam.azim, dist: freeCam.dist, pitchDeg: freeCam.pitchDeg, focusBand: 0.70, focusZ: freeCam.target[2], maxBlur: 5.5, pos });
  };

  const updateTelemetryUI = () => {
    const P = getHook();
    if (!P) return;
    const t = clamp(P.time ?? 0, 0, curDuration);
    if (document.activeElement !== scrubEl) scrubEl.value = t.toFixed(2);
    root.querySelector('#st-time').textContent = `${t.toFixed(2).padStart(5, '0')}s / ${curDuration.toFixed(2)}s`;

    const beat = getBeat(t);
    root.querySelector('#st-beat').textContent = `${beat.actLabel || curMode} · ${beat.id} · ${beat.title || beat.label || ''}`;
    beatsBar.querySelectorAll('.beat-seg').forEach((el) => el.classList.toggle('current', el.dataset.bid === beat.id));

    const tel = getActorsTelemetry();
    if (formatTelemetry) {
      const lines = formatTelemetry(tel, poemCtrl.getMode());
      root.querySelector('#st-sis').textContent = lines[0] || '';
      root.querySelector('#st-bro').textContent = lines[1] || '';
      root.querySelector('#st-env').textContent = lines[2] || '';
    }
    const c = freeMode ? freeCam : (() => { const s = evalShotCam(t); return { target: s.tgt || s.target, azim: s.azim ?? s.yaw, pitchDeg: s.pitchDeg, dist: s.dist }; })();
    root.querySelector('#st-cam').textContent = `${freeMode ? '自由机位' : '电影机位'}: dist=${c.dist.toFixed(1)} pitch=${c.pitchDeg.toFixed(1)}° azim=${c.azim.toFixed(2)} tgt=[${c.target.map((v) => v.toFixed(1)).join(',')}]`;
  };

  const seekTo = (targetSec) => {
    const P = getHook();
    if (!P) return;
    const t = clamp(targetSec, 0, curDuration);
    syncFreeOverride();
    P.restart();
    P.step(t, 30);
    updateTelemetryUI();
  };

  const setPlaying = (next) => {
    playing = Boolean(next);
    btnPlay.textContent = playing ? '⏸ 暂停' : '▶ 播放';
    if (!playing) getHook()?.step(0, 60);
  };

  let ac = null, mSrc = null, mBuf = null, mBufKey = null, mOn = false, musicSeq = 0;
  const stopMusic = ({ resetBtn = true } = {}) => {
    ++musicSeq;
    if (mSrc) {
      try { mSrc.stop(); } catch {}
      try { mSrc.disconnect(); } catch {}
      mSrc = null;
    }
    mOn = false;
    if (resetBtn) {
      btnMusic.classList.remove('active');
      btnMusic.textContent = '♪ 配乐';
    }
  };
  const startMusic = async () => {
    if (!renderScore) {
      toast('四季配乐正在制作中（M6 挂载后可试听）');
      return;
    }
    const seq = ++musicSeq;
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
    if (ac.state === 'suspended') await ac.resume();
    if (seq !== musicSeq) return;
    const key = `${curMode}:${curDuration.toFixed(2)}`;
    if (!mBuf || mBufKey !== key) {
      btnMusic.textContent = '♪ 加载中…';
      try {
        const buf = await renderScore(curDuration, ac.sampleRate);
        if (seq !== musicSeq) return;
        mBuf = buf;
        mBufKey = key;
      } catch (err) {
        if (seq === musicSeq) stopMusic();
        throw err;
      }
    }
    if (mSrc) {
      try { mSrc.stop(); } catch {}
      try { mSrc.disconnect(); } catch {}
      mSrc = null;
    }
    mSrc = ac.createBufferSource();
    mSrc.buffer = mBuf;
    mSrc.loop = true;
    mSrc.connect(ac.destination);
    mSrc.start();
    mOn = true;
    btnMusic.classList.add('active');
    btnMusic.textContent = '🔊 配乐开';
  };

  const setTimeline = ({ duration: nextDur, beats: nextBeats, activeMode: nextMode }) => {
    const wasMusicActive = mOn || btnMusic.textContent === '♪ 加载中…';
    stopMusic({ resetBtn: !wasMusicActive });
    mBuf = null;
    mBufKey = null;
    curDuration = nextDur;
    curBeats = nextBeats;
    if (nextMode) curMode = nextMode;
    scrubEl.max = String(curDuration);
    root.querySelectorAll('[data-season]').forEach((b) => b.classList.toggle('active', b.dataset.season === curMode));
    renderBeats();
    updateTelemetryUI();
    if (wasMusicActive && renderScore) void startMusic();
  };

  root.querySelectorAll('[data-season]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.season;
      const res = onSwitchMode?.(next);
      if (res && res.ok === false && res.reason) toast(res.reason);
    });
  });

  btnPoem.addEventListener('click', () => {
    poemIdx = (poemIdx + 1) % POEM_CYCLE.length;
    const next = POEM_CYCLE[poemIdx];
    poemCtrl.setMode(next.mode);
    btnPoem.textContent = next.label;
    btnPoem.classList.toggle('active', next.mode !== 'off');
    getHook()?.step(0, 60);
    updateTelemetryUI();
  });

  btnCam.addEventListener('click', () => {
    if (!freeMode) {
      const c = evalShotCam(getHook()?.time ?? 0);
      freeCam = { target: [...(c.tgt || c.target)], azim: c.azim ?? c.yaw, pitchDeg: c.pitchDeg, dist: c.dist };
    }
    freeMode = !freeMode;
    btnCam.classList.toggle('active', freeMode);
    btnCam.textContent = freeMode ? '🎥 自由视角开' : '🎬 电影机位';
    syncFreeOverride();
    getHook()?.step(0, 60);
    updateTelemetryUI();
  });

  let drag = null;
  window.addEventListener('contextmenu', (e) => { if (freeMode && e.target.tagName === 'CANVAS') e.preventDefault(); });
  window.addEventListener('pointerdown', (e) => {
    if (e.target.tagName !== 'CANVAS' || !freeMode) return;
    e.preventDefault();
    drag = { x: e.clientX, y: e.clientY, isPan: e.button === 2 || e.button === 1 || e.shiftKey, start: JSON.parse(JSON.stringify(freeCam)) };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || !freeMode) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.isPan) {
      const sc = drag.start.dist * 0.0016, ca = Math.cos(drag.start.azim), sa = Math.sin(drag.start.azim);
      freeCam.target[0] = drag.start.target[0] - dx * ca * sc;
      freeCam.target[2] = drag.start.target[2] + dx * sa * sc;
      freeCam.target[1] = clamp(drag.start.target[1] + dy * sc, 0.2, 14.0);
    } else {
      freeCam.azim = clamp(drag.start.azim - dx * 0.0055, -1.35, 1.35);
      freeCam.pitchDeg = clamp(drag.start.pitchDeg + dy * 0.18, 6.0, 62.0);
    }
    syncFreeOverride();
    getHook()?.step(0, 60);
    updateTelemetryUI();
  });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('wheel', (e) => {
    if (!freeMode || e.target.tagName !== 'CANVAS') return;
    e.preventDefault();
    freeCam.dist = clamp(freeCam.dist * Math.exp(e.deltaY * 0.0012), 8.0, 78.0);
    syncFreeOverride();
    getHook()?.step(0, 60);
    updateTelemetryUI();
  }, { passive: false });

  btnMusic.addEventListener('click', async () => {
    if (mOn || btnMusic.textContent === '♪ 加载中…') {
      stopMusic();
      return;
    }
    await startMusic();
  });

  scrubEl.addEventListener('input', () => { setPlaying(false); seekTo(Number(scrubEl.value)); });
  btnPlay.addEventListener('click', () => setPlaying(!playing));
  root.querySelector('#btn-prev').addEventListener('click', () => { setPlaying(false); seekTo((getHook()?.time ?? 0) - 0.05); });
  root.querySelector('#btn-next').addEventListener('click', () => { setPlaying(false); seekTo((getHook()?.time ?? 0) + 0.05); });
  root.querySelector('#btn-restart').addEventListener('click', () => { seekTo(0); setPlaying(true); });
  root.querySelectorAll('[data-spd]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-spd]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      speedRate = Number(b.dataset.spd);
    });
  });

  let lastNow = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    const P = getHook();
    if (P && playing) {
      const cur = P.time ?? 0;
      if (cur >= curDuration) seekTo(0);
      else {
        syncFreeOverride();
        P.step(Math.min(dt * speedRate, curDuration - cur), 60);
        updateTelemetryUI();
      }
    }
    requestAnimationFrame(tick);
  };

  const api = { seekTo, setPlaying, setTimeline, getTelemetry: getActorsTelemetry, toast };
  window.__studio = api;
  requestAnimationFrame(() => {
    const urlT = Number(new URLSearchParams(location.search).get('t') || '0');
    seekTo(Number.isFinite(urlT) ? urlT : 0);
    requestAnimationFrame(tick);
  });
  return api;
}
