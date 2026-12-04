// papercraft_film / studio_hud.js
// Interactive Multi-Act & Transition-Comparison Director's Workbench (Studio Mode).
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { ACT1_BEATS, DURATION as ACT1_DURATION, getBeatAt as getAct1BeatAt } from './timeline_act1.js?v=24';
import { renderSunnyScore } from './sunny_music.js?v=24';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mountStudioHUD({
  actNumber = 1,
  actKey = null,
  actLabel = null,
  beats = ACT1_BEATS,
  duration = ACT1_DURATION,
  getBeat = getAct1BeatAt,
  poemCtrl,
  evalShotCam,
  setFreeCamOverride,
  getActorsTelemetry,
  formatTelemetry,
}) {
  if (new URLSearchParams(location.search).has('capture')) return null;

  const curKey = actKey || String(actNumber);
  const titlePrefix = actLabel || (curKey === '1' ? '第一幕' : curKey === '2' ? '第二幕' : curKey === '12_book' ? '连播一(翻书)' : '连播二(长镜)');

  let playing = true;
  let speedRate = 1.0;
  let freeMode = false;
  let freeCam = { target: [0, 2.8, 1.5], azim: 0.02, pitchDeg: 19.0, dist: 32.0, focusBand: 0.65, maxBlur: 7.0 };

  const root = document.createElement('div');
  root.id = 'director-studio-hud';
  root.innerHTML = `
    <style>
      #director-studio-hud { font: 12.5px/1.35 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; color: #f6efe0; user-select: none; }
      .hud-card {
        background: rgba(28, 22, 16, 0.80); backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 238, 205, 0.20); border-radius: 10px;
        box-shadow: 0 6px 20px rgba(0,0,0,0.28);
      }
      #hud-top-left { position: fixed; top: 12px; left: 12px; z-index: 30; padding: 8px 11px; width: 310px; max-width: 310px; pointer-events: auto; }
      #hud-top-left > div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #hud-top-right { position: fixed; top: 12px; right: 12px; z-index: 30; padding: 9px 12px; display: flex; flex-direction: column; gap: 7px; pointer-events: auto; }
      #hud-bottom { position: fixed; left: 14px; right: 14px; bottom: 12px; z-index: 30; padding: 9px 14px 11px; pointer-events: auto; }
      .hud-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .hud-label { color: #cbbba0; font-size: 11.5px; margin-right: 2px; }
      .hud-btn {
        background: rgba(255, 244, 222, 0.11); color: #f7efe0; border: 1px solid rgba(255, 238, 205, 0.24);
        border-radius: 6px; padding: 4px 9px; font-size: 12px; cursor: pointer; transition: background 0.12s;
      }
      .hud-btn:hover { background: rgba(255, 244, 222, 0.22); }
      .hud-btn.active { background: #e5a93c; color: #23160a; border-color: #ffd27d; font-weight: 600; }
      .hud-btn.accent { border-color: rgba(162, 224, 132, 0.55); color: #dcf7c8; }
      .hud-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: #ffe3a8; }
      #hud-beats { display: flex; width: 100%; height: 18px; border-radius: 5px; overflow: hidden; margin-bottom: 5px; border: 1px solid rgba(255,255,255,0.14); }
      .beat-seg {
        display: flex; align-items: center; justify-content: center; font-size: 10.5px; color: rgba(255,248,232,0.88);
        border-right: 1px solid rgba(0,0,0,0.35); cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        background: rgba(255, 235, 195, 0.10);
      }
      .beat-seg.trans { background: rgba(130, 196, 108, 0.26); color: #eaffdc; font-weight: 600; }
      .beat-seg.current { background: rgba(229, 169, 60, 0.48); color: #fff; font-weight: 600; }
      #hud-scrub { width: 100%; accent-color: #e5a93c; cursor: pointer; margin: 2px 0 6px; height: 6px; }
      #free-hint { font-size: 11px; color: #ffd584; display: none; }
      #toast-msg {
        position: fixed; top: 56px; left: 50%; transform: translateX(-50%); z-index: 40;
        background: rgba(32, 24, 15, 0.92); color: #ffe59e; border: 1px solid #e5a93c;
        padding: 6px 14px; border-radius: 999px; font-size: 12.5px; display: none;
      }
    </style>

    <div id="toast-msg"></div>

    <div id="hud-top-left" class="hud-card">
      <div style="font-weight:600; color:#ffd782; margin-bottom:4px;" id="st-beat">Beat B1</div>
      <div class="hud-mono" id="st-sis">Sister: -</div>
      <div class="hud-mono" id="st-bro">Brother: -</div>
      <div class="hud-mono" id="st-env" style="color:#c8d8b4;">Env: -</div>
      <div class="hud-mono" id="st-cam" style="color:#b8cde0; margin-top:2px;">Cam: -</div>
    </div>

    <div id="hud-top-right" class="hud-card">
      <div class="hud-row">
        <span class="hud-label">模式对比:</span>
        <button class="hud-btn ${curKey === '12_book' ? 'active' : ''}" data-act="12_book">连播一 · 折页翻书</button>
        <button class="hud-btn ${curKey === '12_onetake' ? 'active' : ''}" data-act="12_onetake">连播二 · 树影长镜</button>
        <button class="hud-btn ${curKey === '1' ? 'active' : ''}" data-act="1">单幕 1</button>
        <button class="hud-btn ${curKey === '2' ? 'active' : ''}" data-act="2">单幕 2</button>
      </div>
      <div class="hud-row">
        <span class="hud-label">诗句样式:</span>
        <button class="hud-btn active" data-poem="sky">A 天空墨字</button>
        <button class="hud-btn" data-poem="ground">B 地面压字</button>
        <button class="hud-btn" data-poem="intertitle">C 幕间诗页</button>
        <button class="hud-btn" data-poem="off">无</button>
      </div>
      <div class="hud-row">
        <span class="hud-label">视角控制:</span>
        <button class="hud-btn active" id="btn-cam-film">🎬 电影机位</button>
        <button class="hud-btn" id="btn-cam-free">🎥 自由鼠标视角</button>
        <button class="hud-btn" id="btn-reset-free" style="display:none;" title="对齐回当前秒电影机位">↺ 对齐电影镜</button>
      </div>
      <div id="free-hint">自由视角已开启：左键拖拽旋转 · 右键(或Shift+左键)平移 · 滚轮缩放远近</div>
      <div class="hud-row">
        ${curKey.startsWith('12_') ? '<button class="hud-btn accent" id="btn-jump-trans">↪ 直跳 1→2 转场 (9.6s)</button>' : ''}
        <button class="hud-btn" id="btn-copy-json">📋 复制当前参数</button>
        <button class="hud-btn" id="btn-snap">📸 干净截图</button>
        <button class="hud-btn" id="btn-music">♪ 配乐</button>
      </div>
    </div>

    <div id="hud-bottom" class="hud-card">
      <div id="hud-beats"></div>
      <input id="hud-scrub" type="range" min="0" max="${duration}" step="0.01" value="0">
      <div class="hud-row" style="justify-content: space-between;">
        <div class="hud-row">
          <button class="hud-btn" id="btn-play" style="min-width:68px; font-weight:600;">⏸ 暂停</button>
          <button class="hud-btn" id="btn-prev" title="后退 0.05s (←)">◀ -0.05s</button>
          <button class="hud-btn" id="btn-next" title="前进 0.05s (→)">+0.05s ▶</button>
          <button class="hud-btn" id="btn-restart" title="回到 0.00s (R)">⏮ 重头</button>
          <span class="hud-mono" id="st-time" style="margin-left:6px; font-size:13px;">00.00s / ${duration.toFixed(2)}s</span>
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

  const toast = (msg) => {
    const el = root.querySelector('#toast-msg');
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(toast._tid);
    toast._tid = setTimeout(() => { el.style.display = 'none'; }, 2200);
  };

  root.querySelectorAll('[data-act]').forEach((b) => {
    b.addEventListener('click', () => {
      const targetKey = b.dataset.act;
      if (targetKey === curKey) return;
      location.search = `?act=${targetKey}`;
    });
  });

  const beatsBar = root.querySelector('#hud-beats');
  beats.forEach((b) => {
    const d = document.createElement('div');
    d.className = `beat-seg${b.isTransition ? ' trans' : ''}`;
    d.dataset.bid = b.id;
    d.style.width = `${((b.t1 - b.t0) / duration) * 100}%`;
    d.textContent = `${b.id} ${b.title}`;
    d.title = `${b.title} (${b.t0.toFixed(1)}–${b.t1.toFixed(1)}s)\n${b.envNote || ''}`;
    d.addEventListener('click', () => {
      setPlaying(false);
      seekTo(b.t0 + 0.05);
    });
    beatsBar.appendChild(d);
  });

  const scrubEl = root.querySelector('#hud-scrub');
  const btnPlay = root.querySelector('#btn-play');
  const getHook = () => window.__papercraft;

  const syncFreeOverride = () => {
    if (!freeMode) {
      setFreeCamOverride(null);
      return;
    }
    const pos = polarCameraPos({
      target: freeCam.target,
      azim: freeCam.azim,
      pitchDeg: freeCam.pitchDeg,
      dist: freeCam.dist,
      time: 0,
      drift: 0,
    });
    setFreeCamOverride({
      tgt: freeCam.target,
      yaw: freeCam.azim,
      dist: freeCam.dist,
      pitchDeg: freeCam.pitchDeg,
      focusBand: 0.72,
      focusZ: freeCam.target[2],
      maxBlur: 5.5,
      pos,
    });
  };

  const refreshFrame = () => {
    const P = getHook();
    if (!P) return;
    syncFreeOverride();
    P.step(0, 60);
    updateTelemetryUI();
  };

  const seekTo = (targetSec) => {
    const P = getHook();
    if (!P) return;
    const t = clamp(targetSec, 0, duration);
    syncFreeOverride();
    P.restart();
    if (t > 0) P.step(t, 30);
    else P.step(0, 30);
    updateTelemetryUI();
  };

  const setPlaying = (next) => {
    playing = next;
    btnPlay.textContent = playing ? '⏸ 暂停' : '▶ 播放';
    if (!playing) getHook()?.step(0, 60);
  };

  const btnJumpTrans = root.querySelector('#btn-jump-trans');
  if (btnJumpTrans) {
    btnJumpTrans.addEventListener('click', () => {
      seekTo(9.60);
      setPlaying(true);
      toast('已跳至 9.60s，正在播放 1→2 转场衔接！');
    });
  }

  root.querySelectorAll('[data-poem]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-poem]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      poemCtrl.setMode(b.dataset.poem);
      refreshFrame();
    });
  });

  root.querySelectorAll('[data-spd]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-spd]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      speedRate = Number(b.dataset.spd);
    });
  });

  const btnFilm = root.querySelector('#btn-cam-film');
  const btnFree = root.querySelector('#btn-cam-free');
  const btnResetFree = root.querySelector('#btn-reset-free');
  const freeHint = root.querySelector('#free-hint');

  const copyFilmToFree = () => {
    const t = getHook()?.time ?? 0;
    const c = evalShotCam(t);
    freeCam = { target: [...c.tgt], azim: c.yaw, pitchDeg: c.pitchDeg, dist: c.dist };
  };

  btnFilm.addEventListener('click', () => {
    freeMode = false;
    btnFilm.classList.add('active');
    btnFree.classList.remove('active');
    btnResetFree.style.display = 'none';
    freeHint.style.display = 'none';
    refreshFrame();
  });

  btnFree.addEventListener('click', () => {
    if (!freeMode) copyFilmToFree();
    freeMode = true;
    btnFree.classList.add('active');
    btnFilm.classList.remove('active');
    btnResetFree.style.display = 'inline-block';
    freeHint.style.display = 'block';
    refreshFrame();
  });

  btnResetFree.addEventListener('click', () => {
    copyFilmToFree();
    refreshFrame();
  });

  let drag = null;
  window.addEventListener('contextmenu', (e) => { if (freeMode && e.target.tagName === 'CANVAS') e.preventDefault(); });
  window.addEventListener('pointerdown', (e) => {
    if (e.target.tagName !== 'CANVAS' || !freeMode) return;
    e.preventDefault();
    const isPan = e.button === 2 || e.button === 1 || e.shiftKey;
    drag = { x: e.clientX, y: e.clientY, isPan, start: JSON.parse(JSON.stringify(freeCam)) };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || !freeMode) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.isPan) {
      const scale = drag.start.dist * 0.0016;
      const ca = Math.cos(drag.start.azim), sa = Math.sin(drag.start.azim);
      freeCam.target[0] = drag.start.target[0] - (dx * ca) * scale;
      freeCam.target[2] = drag.start.target[2] + (dx * sa) * scale;
      freeCam.target[1] = clamp(drag.start.target[1] + dy * scale, 0.2, 14.0);
    } else {
      freeCam.azim = clamp(drag.start.azim - dx * 0.0055, -1.35, 1.35);
      freeCam.pitchDeg = clamp(drag.start.pitchDeg + dy * 0.18, 6.0, 62.0);
    }
    refreshFrame();
  });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('wheel', (e) => {
    if (!freeMode || e.target.tagName !== 'CANVAS') return;
    e.preventDefault();
    freeCam.dist = clamp(freeCam.dist * Math.exp(e.deltaY * 0.0012), 8.0, 78.0);
    refreshFrame();
  }, { passive: false });

  scrubEl.addEventListener('input', () => { setPlaying(false); seekTo(Number(scrubEl.value)); });
  btnPlay.addEventListener('click', () => setPlaying(!playing));
  root.querySelector('#btn-prev').addEventListener('click', () => { setPlaying(false); seekTo((getHook()?.time ?? 0) - 0.05); });
  root.querySelector('#btn-next').addEventListener('click', () => { setPlaying(false); seekTo((getHook()?.time ?? 0) + 0.05); });
  root.querySelector('#btn-restart').addEventListener('click', () => { seekTo(0); setPlaying(true); });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); setPlaying(false); seekTo((getHook()?.time ?? 0) - (e.shiftKey ? 0.25 : 0.05)); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); setPlaying(false); seekTo((getHook()?.time ?? 0) + (e.shiftKey ? 0.25 : 0.05)); }
    else if (e.code === 'KeyR') { seekTo(0); }
    else if (e.code === 'KeyT' && curKey.startsWith('12_')) { seekTo(9.60); setPlaying(true); }
  });

  root.querySelector('#btn-copy-json').addEventListener('click', async () => {
    const t = +(getHook()?.time ?? 0).toFixed(2);
    const c = freeMode ? freeCam : (() => { const s = evalShotCam(t); return { target: s.tgt, azim: s.yaw, pitchDeg: s.pitchDeg, dist: s.dist }; })();
    const tel = getActorsTelemetry();
    const payload = {
      mode: curKey,
      time: t,
      beat: getBeat(t).id,
      poemMode: poemCtrl.getMode(),
      cameraMode: freeMode ? 'free' : 'film',
      camera: {
        target: c.target.map((v) => +v.toFixed(2)),
        dist: +c.dist.toFixed(2),
        pitchDeg: +c.pitchDeg.toFixed(1),
        azim: +c.azim.toFixed(3),
      },
      telemetry: tel,
    };
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    toast('已复制当前秒数 + 机位参数 JSON！');
  });

  root.querySelector('#btn-snap').addEventListener('click', () => {
    const P = getHook();
    if (!P) return;
    const t = (P.time ?? 0).toFixed(2);
    P.step(0, 60);
    const cv = document.querySelector('canvas');
    const url = cv.toDataURL('image/jpeg', 0.94);
    const a = document.createElement('a');
    a.href = url;
    a.download = `papercraft_${curKey}_t${t}s_${poemCtrl.getMode()}.jpg`;
    a.click();
    toast(`已下载干净无UI截图: papercraft_${curKey}_t${t}s_${poemCtrl.getMode()}.jpg`);
  });

  let ac = null, mSrc = null, mOn = false;
  const btnMusic = root.querySelector('#btn-music');
  btnMusic.addEventListener('click', async () => {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
    if (ac.state === 'suspended') await ac.resume();
    if (mOn && mSrc) {
      try { mSrc.stop(); } catch {}
      mOn = false;
      btnMusic.classList.remove('active');
      btnMusic.textContent = '♪ 配乐';
      return;
    }
    btnMusic.textContent = '♪ 加载中…';
    const buf = await renderSunnyScore(duration, ac.sampleRate, 0);
    mSrc = ac.createBufferSource();
    mSrc.buffer = buf;
    mSrc.loop = true;
    mSrc.connect(ac.destination);
    mSrc.start();
    mOn = true;
    btnMusic.classList.add('active');
    btnMusic.textContent = '🔊 配乐开';
  });

  function updateTelemetryUI() {
    const P = getHook();
    if (!P) return;
    const t = clamp(P.time ?? 0, 0, duration);
    if (document.activeElement !== scrubEl) scrubEl.value = t.toFixed(2);
    root.querySelector('#st-time').textContent = `${t.toFixed(2).padStart(5, '0')}s / ${duration.toFixed(2)}s`;

    const beat = getBeat(t);
    root.querySelector('#st-beat').textContent = `${titlePrefix} · ${beat.id} · ${beat.title}`;
    beatsBar.querySelectorAll('.beat-seg').forEach((el) => el.classList.toggle('current', el.dataset.bid === beat.id));

    const tel = getActorsTelemetry();
    if (formatTelemetry) {
      const lines = formatTelemetry(tel, poemCtrl.getMode());
      root.querySelector('#st-sis').textContent = lines[0] || '';
      root.querySelector('#st-bro').textContent = lines[1] || '';
      root.querySelector('#st-env').textContent = lines[2] || '';
    } else {
      root.querySelector('#st-sis').textContent = `姐: ${tel.sister.action} [${tel.sister.pose}] @ (${tel.sister.x}, ${tel.sister.z})`;
      root.querySelector('#st-bro').textContent = `弟: ${tel.brother.action} [${tel.brother.pose}, ${tel.brother.speed}m/s] @ (${tel.brother.x}, ${tel.brother.z})`;
      root.querySelector('#st-env').textContent = `飞机: (${tel.plane.join(', ')}) | 诗句: ${poemCtrl.getMode()}`;
    }

    const c = freeMode ? freeCam : (() => { const s = evalShotCam(t); return { target: s.tgt, azim: s.yaw, pitchDeg: s.pitchDeg, dist: s.dist }; })();
    root.querySelector('#st-cam').textContent = `${freeMode ? '自由机位' : '电影机位'}: dist=${c.dist.toFixed(1)} pitch=${c.pitchDeg.toFixed(1)}° azim=${c.azim.toFixed(2)} tgt=[${c.target.map((v) => v.toFixed(1)).join(',')}]`;
  }

  let lastNow = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    const P = getHook();
    if (P && playing) {
      const cur = P.time ?? 0;
      if (cur >= duration) {
        seekTo(0);
      } else {
        syncFreeOverride();
        P.step(Math.min(dt * speedRate, duration - cur), 60);
        updateTelemetryUI();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(() => {
    const urlT = Number(new URLSearchParams(location.search).get('t') || '0');
    seekTo(Number.isFinite(urlT) ? urlT : 0);
    requestAnimationFrame(tick);
  });

  return { seekTo, setPlaying };
}
