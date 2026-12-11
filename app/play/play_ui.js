// papercraft_film / play / play_ui.js
// Zero-Emoji Cotton-Paper Craft UI: Safe Pause Sheet (zero accidental flight exit), Hand-Painted Mini Season Dock,
// Flick Wind Preview, Sky Wake Poems & Keepsake Postcard PNG Composer.
import { FILM_CONFIG } from '../seasons/film_config.js';
import { getStageSize, isStageRotated } from './play_world_helpers.js';

const SEASON_STYLE = {
  spring: { dark: false, c1: '#35200e', c2: '#4d3017', sh: '0 1px 10px rgba(252,248,232,0.95), 0 1px 2px rgba(255,252,244,0.98)' },
  summer: { dark: false, c1: '#281a0c', c2: '#412b15', sh: '0 1px 10px rgba(242,251,255,0.95), 0 1px 2px rgba(255,253,246,0.98)' },
  autumn: { dark: false, c1: '#351e0b', c2: '#4e2e14', sh: '0 1px 10px rgba(252,246,232,0.95), 0 1px 2px rgba(255,252,242,0.98)' },
  winter: { dark: true,  c1: '#ffebb6', c2: '#ffdf92', sh: '0 2px 14px rgba(5,9,28,0.96), 0 0 18px rgba(255,224,145,0.42)' },
};

const SVG_PAUSE = '<line x1="9" y1="6" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="18"/>';
const SVG_PLANE = '<path d="M21 3L3 11l7 2.5L21 3z"/><path d="M10 13.5V20l3.5-4"/>';
const SVG_SOUND_ON = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>';
const SVG_SOUND_OFF = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

function buildCharSpans(el, text) {
  el.textContent = '';
  const spans = [];
  for (const ch of Array.from(text || '')) {
    const sp = document.createElement('span');
    sp.textContent = ch === ' ' ? '\u00A0' : ch;
    sp.style.opacity = '0';
    el.appendChild(sp);
    spans.push(sp);
  }
  return spans;
}

export function createPlayUI(callbacks = {}) {
  const $ = (id) => document.getElementById(id);
  const elLoad = $('play-loading');
  const elLoadFill = $('ld-fill');
  const elLoadSub = elLoad?.querySelector('.ld-sub');
  const elCover = $('cover-overlay');
  const elTopBar = $('top-bar');
  const elStarsTag = $('pill-stars');
  const elStarsNum = $('stars-num');
  const elActionBtn = $('btn-action-top');
  const elActionIco = $('ico-action-top');
  const elCamViewBtn = $('btn-cam-view');
  const elPostcardTop = $('btn-postcard-top');
  const elFlightInvite = $('btn-flight-invite');
  const elMuteBtn = $('btn-mute');
  const elSoundIco = $('ico-sound');
  const elSkyPoem = $('sky-poem');
  const elPoemL1 = elSkyPoem.querySelector('.sp-l1');
  const elPoemL2 = elSkyPoem.querySelector('.sp-l2');
  const elFlickSvg = $('flick-svg');
  const elFlickPath = $('flick-path');
  const elFlickHead = $('flick-head');
  const elFlickCue = $('flick-cue');
  const elWhisper = $('hint-whisper');
  const elToast = $('toast-pill');
  const elPauseOverlay = $('pause-overlay');
  const elPauseCard = elPauseOverlay?.querySelector('.pause-card');
  const elDed = $('dedication-banner');
  const elFinale = $('finale-card');
  const elFinaleScore = $('finale-score');
  const elSavePostcard = $('btn-save-postcard');
  const elSavePostcardTxt = $('save-postcard-txt');
  const elToyDock = $('toybox-dock');

  $('cover-title').textContent = FILM_CONFIG.title;
  $('cover-sub').textContent = FILM_CONFIG.subtitle;
  elDed.querySelector('.ded-t').textContent = FILM_CONFIG.dedication.title;
  elDed.querySelector('.ded-s').textContent = FILM_CONFIG.dedication.subtitle;

  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let activePoemSeason = null;
  let chars1 = [], chars2 = [];
  let currentMode = 'cover';

  const tryFullscreen = () => {
    if (!isTouch) return;
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      root.requestFullscreen().then(() => {
        screen.orientation?.lock?.('landscape').catch(() => {});
      }).catch(() => {});
    }
  };

  $('btn-start-flight').addEventListener('click', () => { tryFullscreen(); callbacks.onStartFlight?.(); });
  $('btn-cover-toybox').addEventListener('click', () => { tryFullscreen(); callbacks.onEnterToybox?.(); });
  $('btn-replay').addEventListener('click', () => callbacks.onReplayFlight?.());
  $('btn-enter-toybox').addEventListener('click', () => callbacks.onEnterToybox?.());
  elSavePostcard.addEventListener('click', () => callbacks.onSavePostcard?.());
  elPostcardTop?.addEventListener('click', () => callbacks.onSavePostcard?.());
  elCamViewBtn?.addEventListener('click', () => callbacks.onCycleCamView?.());
  elFlightInvite?.addEventListener('click', () => { hideFlightInvite(); callbacks.onReplayFlight?.(); });

  // Safe Pause Sheet buttons (prevents accidental flight progress loss!)
  $('btn-resume-flight').addEventListener('click', () => callbacks.onResumeFlight?.());
  $('btn-pause-replay').addEventListener('click', () => callbacks.onReplayFlight?.());
  $('btn-pause-toybox').addEventListener('click', () => callbacks.onEnterToybox?.());
  elPauseOverlay.addEventListener('click', (e) => {
    if (e.target === elPauseOverlay) callbacks.onResumeFlight?.();
  });

  elActionBtn.addEventListener('click', () => {
    if (currentMode === 'toybox' || currentMode === 'finale') callbacks.onReplayFlight?.();
    else callbacks.onPauseFlight?.();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && (currentMode === 'flying' || currentMode === 'aim')) {
      callbacks.onTogglePause?.();
    } else if (e.code === 'KeyV' && (currentMode === 'flying' || currentMode === 'aim')) {
      callbacks.onCycleCamView?.();
    }
  });

  elMuteBtn.addEventListener('click', () => {
    const muted = callbacks.onToggleMute?.();
    elSoundIco.innerHTML = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  elToyDock.querySelectorAll('.season-dot[data-season]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onSelectSeason?.(btn.dataset.season));
  });

  const setPaused = (paused) => {
    elPauseOverlay.classList.toggle('visible', !!paused);
  };

  const setMode = (mode) => {
    currentMode = mode;
    setPaused(false);
    elCover.classList.toggle('hidden', mode !== 'cover');
    elTopBar.classList.toggle('visible', mode !== 'cover');
    elStarsTag.style.display = (mode === 'aim' || mode === 'flying') ? 'inline-flex' : 'none';
    elFlickCue.classList.toggle('visible', mode === 'aim');
    if (mode !== 'aim') elFlickSvg.style.display = 'none';
    if (elCamViewBtn) elCamViewBtn.style.display = (mode === 'aim' || mode === 'flying') ? 'inline-flex' : 'none';
    if (elPostcardTop) elPostcardTop.style.display = mode === 'toybox' ? 'inline-flex' : 'none';
    if (elWhisper) {
      elWhisper.classList.toggle('explore', mode === 'toybox');
      if (mode === 'cover' || mode === 'finale' || mode === 'aim') elWhisper.classList.remove('visible');
    }
    elDed.style.display = mode === 'finale' ? 'block' : 'none';
    elFinale.classList.toggle('visible', mode === 'finale');
    elToyDock.classList.toggle('visible', mode === 'toybox');
    const isExplore = mode === 'toybox' || mode === 'finale';
    elActionIco.innerHTML = isExplore ? SVG_PLANE : SVG_PAUSE;
    elActionBtn.classList.toggle('play-pill', mode === 'toybox');
    elActionBtn.title = isExplore ? '放飞纸飞机' : '暂停';
    elActionBtn.style.display = mode === 'finale' ? 'none' : 'inline-flex';
    if (mode !== 'toybox') hideFlightInvite();
    if (mode === 'cover' || mode === 'toybox' || mode === 'finale') elSkyPoem.style.display = 'none';
  };

  const setSeason = (seasonId) => {
    const st = SEASON_STYLE[seasonId] || SEASON_STYLE.spring;
    [elStarsTag, elFlickCue, elWhisper, elPauseCard, elCamViewBtn, elPostcardTop, elActionBtn, elMuteBtn, elToyDock, elToast].forEach((el) => el?.classList.toggle('dark', st.dark));
    elToyDock.querySelectorAll('.season-dot[data-season]').forEach((b) => {
      b.classList.toggle('active', b.dataset.season === seasonId);
    });
  };

  const setStars = (collected, total) => {
    elStarsNum.textContent = `${collected} / ${total}`;
    elFinaleScore.textContent = `${collected} / ${total}`;
  };

  const updateFlickStroke = (active, pts = []) => {
    if (!active || pts.length < 2) { elFlickSvg.style.display = 'none'; return; }
    const { w: W, h: H } = getStageSize();
    elFlickSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    elFlickSvg.style.display = 'block';
    const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    elFlickPath.setAttribute('d', d);
    const p1 = pts[pts.length - 2], p2 = pts[pts.length - 1];
    const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
    const a1 = ang + 2.55, a2 = ang - 2.55, r = 13;
    elFlickHead.setAttribute('d', `M ${(p2[0] + Math.cos(a1) * r).toFixed(1)} ${(p2[1] + Math.sin(a1) * r).toFixed(1)} L ${p2[0].toFixed(1)} ${p2[1].toFixed(1)} L ${(p2[0] + Math.cos(a2) * r).toFixed(1)} ${(p2[1] + Math.sin(a2) * r).toFixed(1)}`);
  };

  const updateSkyPoem = (seasonId, progress01, visible) => {
    if (!visible || !FILM_CONFIG.poems[seasonId]) { elSkyPoem.style.display = 'none'; return; }
    if (activePoemSeason !== seasonId) {
      activePoemSeason = seasonId;
      const p = FILM_CONFIG.poems[seasonId];
      const st = SEASON_STYLE[seasonId] || SEASON_STYLE.spring;
      elSkyPoem.style.color = st.c1; elPoemL2.style.color = st.c2; elSkyPoem.style.textShadow = st.sh;
      chars1 = buildCharSpans(elPoemL1, p.line1);
      chars2 = buildCharSpans(elPoemL2, p.line2);
    }
    elSkyPoem.style.display = 'block';
    const fadeOut = progress01 > 0.84 ? smooth(1 - (progress01 - 0.84) / 0.16) : 1;
    const brush = clamp(progress01 / 0.56, 0, 1.35);
    const revealLine = (spans, lag) => {
      const n = Math.max(1, spans.length);
      for (let i = 0; i < n; i++) {
        const u = smooth((brush - lag - (i / n) * 0.72) / 0.18);
        spans[i].style.opacity = (u * fadeOut).toFixed(3);
        const dy = (1 - u) * 5;
        spans[i].style.transform = dy > 0.1 ? `translate3d(0,${dy.toFixed(1)}px,0)` : 'none';
      }
    };
    revealLine(chars1, 0.0); revealLine(chars2, 0.18);
  };

  // Aspect-Ratio-Preserving (ZERO squash!) 4-Season Keepsake Postcard: Clean Name + Season Poem only!
  const renderPostcardDataUrl = (webglCanvas, seasonId = 'winter') => {
    const W = 1440, H = 940, pad = 36, footerH = 114;
    const imgW = W - pad * 2, imgH = H - pad * 2 - footerH; // 1368 x 754 (~1.81:1)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#faf3e2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(138, 98, 52, 0.24)'; g.lineWidth = 1.5;
    g.strokeRect(16, 16, W - 32, H - 32);

    // Center-crop source canvas with exact aspect preservation so figures are NEVER squashed or stretched!
    const sw0 = webglCanvas.width || 1280, sh0 = webglCanvas.height || 720;
    const srcRatio = sw0 / Math.max(1, sh0), dstRatio = imgW / imgH;
    let sx = 0, sy = 0, sw = sw0, sh = sh0;
    if (srcRatio > dstRatio) { sw = sh0 * dstRatio; sx = (sw0 - sw) * 0.5; }
    else { sh = sw0 / dstRatio; sy = (sh0 - sh) * 0.5; }
    g.drawImage(webglCanvas, sx, sy, sw, sh, pad, pad, imgW, imgH);
    g.strokeStyle = 'rgba(92, 58, 24, 0.22)'; g.lineWidth = 1.5; g.strokeRect(pad, pad, imgW, imgH);

    const poem = FILM_CONFIG.poems[seasonId] || FILM_CONFIG.poems.winter;
    const footTop = pad + imgH;
    // Left: Clean sibling names only
    g.fillStyle = '#3b2410';
    g.textAlign = 'left';
    g.font = '600 32px "Kaiti SC", "STKaiti", "Songti SC", serif';
    g.fillText(FILM_CONFIG.cast.pairText, pad + 4, footTop + 66);

    // Right: Season theme poem (2 lines, right-aligned, airy & poetic)
    g.textAlign = 'right';
    g.fillStyle = '#5a3b1e';
    g.font = '500 22px "Kaiti SC", "STKaiti", "Songti SC", serif';
    g.fillText(poem.line1, W - pad - 4, footTop + 48);
    g.fillStyle = '#7b5834';
    g.font = '500 20px "Kaiti SC", "STKaiti", "Songti SC", serif';
    g.fillText(poem.line2, W - pad - 4, footTop + 82);
    return cv.toDataURL('image/png');
  };

  let inviteTimer = null;
  const hideFlightInvite = () => {
    clearTimeout(inviteTimer);
    elFlightInvite?.classList.remove('visible');
  };
  const showFlightInvite = (autoHideMs = 9500) => {
    if (!elFlightInvite || currentMode !== 'toybox') return;
    elFlightInvite.classList.add('visible');
    clearTimeout(inviteTimer);
    inviteTimer = setTimeout(() => elFlightInvite.classList.remove('visible'), autoHideMs);
  };

  let whisperTimer = null;
  const setWhisper = (msg, { autoHideMs = 0 } = {}) => {
    if (!elWhisper) return;
    clearTimeout(whisperTimer);
    if (!msg) { elWhisper.classList.remove('visible'); return; }
    elWhisper.textContent = msg;
    elWhisper.classList.add('visible');
    if (autoHideMs > 0) whisperTimer = setTimeout(() => elWhisper.classList.remove('visible'), autoHideMs);
  };

  let toastTimer = null;
  const showToast = (msg) => {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('visible'), 1700);
  };

  const setLoadProgress = (ratio, subText) => {
    const pct = Math.round(clamp(ratio, 0, 1) * 100);
    if (elLoadFill) elLoadFill.style.width = `${pct}%`;
    if (subText && elLoadSub) elLoadSub.textContent = subText;
  };
  const hideLoading = () => { elLoad.classList.add('hide'); setTimeout(() => elLoad.remove(), 400); };

  return {
    setMode, setPaused, setSeason, setStars, updateFlickStroke, updateSkyPoem,
    renderPostcardDataUrl, setLoadProgress, hideLoading, setWhisper, showToast, showFlightInvite, hideFlightInvite,
    isTouch: () => isTouch,
    isPortrait: () => false,
    isRotated: isStageRotated,
    getActivePoemText: () => (elSkyPoem.style.display === 'none' ? '' : elSkyPoem.textContent.trim()),
    flashSavedPostcard: (seasonLabel = '') => {
      if (elSavePostcardTxt) {
        elSavePostcardTxt.textContent = '已保存';
        setTimeout(() => { elSavePostcardTxt.textContent = '存明信片'; }, 1800);
      }
      showToast(seasonLabel ? `${seasonLabel} · 明信片已保存` : '明信片已保存');
    },
  };
}
