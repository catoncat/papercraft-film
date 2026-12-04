// papercraft_film / poem_modes.js
// Plane-Wake Borderless Sky Typography (`纸飞机掠空写诗`):
//   Each character crystallizes directly in the wake of the passing 3D golden paper airplane's screen X coordinate
//   (`planeScreenX`), with Line 2 rippling smoothly half a wing-beat behind Line 1 — ZERO boxes, cards, or bars!

const DEFAULT_LINE_1 = '风吹起少年的第一场远行';
const DEFAULT_LINE_2 = '幸好身旁，一直有你安静同行';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

const fadeBell = (t, tIn0, tIn1, tOut0, tOut1) => {
  if (t <= tIn0 || t >= tOut1) return 0;
  if (t < tIn1) return smooth((t - tIn0) / Math.max(1e-4, tIn1 - tIn0));
  if (t > tOut0) return smooth(1 - (t - tOut0) / Math.max(1e-4, tOut1 - tOut0));
  return 1;
};

function buildCharSpans(container, text) {
  const chars = Array.from(text || '');
  const spans = [];
  container.textContent = '';
  for (const ch of chars) {
    const sp = document.createElement('span');
    sp.textContent = ch === ' ' ? '\u00A0' : ch;
    sp.style.display = 'inline-block';
    sp.style.willChange = 'opacity, transform';
    container.appendChild(sp);
    spans.push(sp);
  }
  return spans;
}

export function createDualPoemController(THREE, scene, entries) {
  let mode = 'sky';

  const items = entries.map((e, idx) => {
    const skyColor = e.skyColor || '#35200e';
    const skyColor2 = e.skyColor2 || '#4d3017';
    const skyLeft = e.skyLeft || '50%';
    const centerFrac = parseFloat(skyLeft) / 100;
    const skyEl = document.createElement('div');
    skyEl.className = `poem-sky poem-sky-${idx}`;
    Object.assign(skyEl.style, {
      position: 'fixed',
      top: e.skyTop || '8.8%',
      left: skyLeft,
      transform: 'translateX(-50%)',
      zIndex: '13',
      pointerEvents: 'none',
      display: 'none',
      whiteSpace: 'nowrap',
      color: skyColor,
      mixBlendMode: 'normal',
      background: 'none',
      border: 'none',
      boxShadow: 'none',
      padding: '0',
      textShadow: e.skyShadow ?? '0 1px 10px rgba(255,250,238,0.94), 0 1px 2px rgba(255,252,244,0.98)',
      textAlign: 'center',
      fontFamily: '"Kaiti SC", "STKaiti", "Songti SC", "STSong", "Noto Serif CJK SC", serif',
      fontSize: 'clamp(20px, 1.88vw, 27px)',
      fontWeight: '600',
      letterSpacing: '0.09em',
      lineHeight: '1.58',
    });

    const skyL1 = document.createElement('div');
    const skyL2 = document.createElement('div');
    skyL2.style.color = skyColor2;
    skyL2.style.fontSize = '0.92em';
    skyL2.style.marginTop = '2px';
    const chars1 = buildCharSpans(skyL1, e.line1);
    const chars2 = buildCharSpans(skyL2, e.line2);
    skyEl.append(skyL1, skyL2);
    document.body.appendChild(skyEl);

    let dedEl = null;
    let dedChars1 = [], dedChars2 = [];
    if (e.dedication) {
      dedEl = document.createElement('div');
      dedEl.className = `poem-dedication poem-dedication-${idx}`;
      Object.assign(dedEl.style, {
        position: 'fixed',
        top: e.dedication.top || '5.4%',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '15',
        pointerEvents: 'none',
        display: 'none',
        whiteSpace: 'nowrap',
        textAlign: 'center',
        background: 'none',
        border: 'none',
        boxShadow: 'none',
        padding: '0',
        fontFamily: '"Songti SC", "STSong", "Kaiti SC", "Noto Serif CJK SC", serif',
        textShadow: '0 2px 16px rgba(4,8,26,0.95), 0 0 20px rgba(255,222,140,0.42)',
      });
      const dTitle = document.createElement('div');
      Object.assign(dTitle.style, {
        color: '#fff1c4', fontSize: 'clamp(22px, 2.22vw, 33px)', fontWeight: '600', letterSpacing: '0.20em', marginBottom: '6px',
      });
      const dSub = document.createElement('div');
      Object.assign(dSub.style, {
        color: '#f5d996', fontSize: 'clamp(13px, 1.18vw, 17px)', letterSpacing: '0.24em',
      });
      dedChars1 = buildCharSpans(dTitle, e.dedication.title);
      dedChars2 = buildCharSpans(dSub, e.dedication.subtitle);
      dedEl.append(dTitle, dSub);
      document.body.appendChild(dedEl);
    }

    return { ...e, centerFrac, skyEl, chars1, chars2, dedEl, dedChars1, dedChars2 };
  });

  const applyTimedReveal = (spans, tRel, stepSec, durSec, outMul) => {
    for (let i = 0; i < spans.length; i++) {
      const u = smooth((tRel - i * stepSec) / durSec);
      const op = u * outMul, dy = (1 - u) * 4.5;
      spans[i].style.opacity = op.toFixed(3);
      spans[i].style.transform = dy > 0.05 ? `translate3d(0, ${dy.toFixed(2)}px, 0)` : 'none';
    }
  };

  // Brush characters open directly as the 3D paper airplane's `planeScreenX` passes over each character's screen X!
  const applyWakeReveal = (spans, centerFrac, charStepFrac, brushX, lagFrac, rampFrac, outMul) => {
    const n = spans.length;
    for (let i = 0; i < n; i++) {
      const charX = centerFrac + (i - (n - 1) * 0.5) * charStepFrac;
      const u = smooth((brushX - (charX + lagFrac)) / rampFrac);
      const op = u * outMul, dy = (1 - u) * 4.5;
      spans[i].style.opacity = op.toFixed(3);
      spans[i].style.transform = dy > 0.05 ? `translate3d(0, ${dy.toFixed(2)}px, 0)` : 'none';
    }
  };

  const update = (t, planeScreenX = null) => {
    for (const it of items) {
      const [tIn0, tWriteDone, tOut0, tOut1] = it.skyWindow;
      const outMul = t > tOut0 ? smooth(1 - (t - tOut0) / Math.max(1e-4, tOut1 - tOut0)) : 1;
      const visible = mode === 'sky' && t > tIn0 && t < tOut1 && outMul > 0.005;

      if (visible) {
        it.skyEl.style.display = 'block';
        it.skyEl.style.opacity = '1';
        if (planeScreenX != null) {
          // Once `t >= tWriteDone`, lock `brushX = 2.0` so the written poem stays steady even when the plane loops back!
          const brushX = t >= tWriteDone ? 2.0 : planeScreenX;
          applyWakeReveal(it.chars1, it.centerFrac, 0.0205, brushX, -0.015, 0.052, outMul);
          applyWakeReveal(it.chars2, it.centerFrac, 0.0190, brushX,  0.052, 0.058, outMul);
        } else {
          applyTimedReveal(it.chars1, t - tIn0, 0.042, 0.36, outMul);
          applyTimedReveal(it.chars2, t - (tIn0 + 0.65), 0.038, 0.36, outMul);
        }
      } else {
        it.skyEl.style.display = 'none';
      }

      if (it.dedEl) {
        if (mode !== 'off' && it.dedication?.window) {
          const [dIn0, dIn1, dOut0, dOut1] = it.dedication.window;
          const dop = fadeBell(t, dIn0, dIn1, dOut0, dOut1);
          if (dop > 0.01) {
            it.dedEl.style.display = 'block';
            it.dedEl.style.opacity = dop.toFixed(3);
            const dOut = t > dOut0 ? smooth(1 - (t - dOut0) / Math.max(1e-4, dOut1 - dOut0)) : 1;
            applyTimedReveal(it.dedChars1, t - dIn0, 0.045, 0.42, dOut);
            applyTimedReveal(it.dedChars2, t - (dIn0 + 0.55), 0.026, 0.38, dOut);
          } else {
            it.dedEl.style.display = 'none';
          }
        } else {
          it.dedEl.style.display = 'none';
        }
      }
    }
  };

  const drawWakeLine2D = (ctx, chars, centerX, baseY, W, letterSpacingPx, color, shadows, brushX, lagFrac, rampFrac, outMul, dyScale) => {
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacingPx * Math.max(0, chars.length - 1);
    let curX = centerX - totalW * 0.5;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    for (let i = 0; i < chars.length; i++) {
      const charCenterFrac = (curX + widths[i] * 0.5) / W;
      const u = smooth((brushX - (charCenterFrac + lagFrac)) / rampFrac);
      const op = u * outMul;
      if (op > 0.004) {
        const dy = (1 - u) * 4.5 * dyScale;
        ctx.globalAlpha = op;
        for (const sh of shadows) {
          ctx.shadowColor = sh.color;
          ctx.shadowBlur = sh.blur * dyScale;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = sh.oy * dyScale;
          ctx.fillText(chars[i], curX, baseY + dy);
        }
      }
      curX += widths[i] + letterSpacingPx;
    }
  };

  const drawTimedLine2D = (ctx, chars, centerX, baseY, letterSpacingPx, color, shadows, tRel, stepSec, durSec, outMul, dyScale) => {
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacingPx * Math.max(0, chars.length - 1);
    let curX = centerX - totalW * 0.5;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    for (let i = 0; i < chars.length; i++) {
      const u = smooth((tRel - i * stepSec) / durSec);
      const op = u * outMul;
      if (op > 0.004) {
        const dy = (1 - u) * 4.5 * dyScale;
        ctx.globalAlpha = op;
        for (const sh of shadows) {
          ctx.shadowColor = sh.color;
          ctx.shadowBlur = sh.blur * dyScale;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = sh.oy * dyScale;
          ctx.fillText(chars[i], curX, baseY + dy);
        }
      }
      curX += widths[i] + letterSpacingPx;
    }
  };

  const drawToCanvas2D = (ctx, W, H, t, planeScreenX = null) => {
    if (mode === 'off') return;
    const kScale = H / 1080;
    const poemFont1 = Math.round(35 * kScale), poemFont2 = Math.round(32 * kScale);
    const dedFont1 = Math.round(42 * kScale), dedFont2 = Math.round(21 * kScale);
    const fontStack = '"Kaiti SC", "STKaiti", "Songti SC", "STSong", "PingFang SC", serif';
    const dedStack = '"Songti SC", "STSong", "Kaiti SC", "PingFang SC", serif';

    ctx.save();
    for (const it of items) {
      const [tIn0, tWriteDone, tOut0, tOut1] = it.skyWindow;
      const outMul = t > tOut0 ? smooth(1 - (t - tOut0) / Math.max(1e-4, tOut1 - tOut0)) : 1;
      if (mode === 'sky' && t > tIn0 && t < tOut1 && outMul > 0.005) {
        const y1 = H * (parseFloat(it.skyTop || '8.8%') / 100);
        const y2 = y1 + poemFont1 * 1.58;
        const cx = W * it.centerFrac;
        const isDarkBg = (it.skyColor || '').toLowerCase().startsWith('#ff');
        const shadows = isDarkBg
          ? [{ color: 'rgba(5,9,28,0.95)', blur: 16, oy: 2 }, { color: 'rgba(255,224,145,0.40)', blur: 20, oy: 0 }]
          : [{ color: 'rgba(255,250,238,0.94)', blur: 12, oy: 1 }, { color: 'rgba(255,252,244,0.98)', blur: 3, oy: 1 }];
        const c1 = Array.from(it.line1 || '').map((c) => (c === ' ' ? '\u00A0' : c));
        const c2 = Array.from(it.line2 || '').map((c) => (c === ' ' ? '\u00A0' : c));
        const brushX = t >= tWriteDone ? 2.0 : (planeScreenX ?? 2.0);

        ctx.font = `600 ${poemFont1}px ${fontStack}`;
        drawWakeLine2D(ctx, c1, cx, y1, W, poemFont1 * 0.09, it.skyColor || '#35200e', shadows, brushX, -0.015, 0.052, outMul, kScale);
        ctx.font = `600 ${poemFont2}px ${fontStack}`;
        drawWakeLine2D(ctx, c2, cx, y2, W, poemFont2 * 0.09, it.skyColor2 || '#4d3017', shadows, brushX, 0.052, 0.058, outMul, kScale);
      }

      if (it.dedication?.window) {
        const [dIn0, dIn1, dOut0, dOut1] = it.dedication.window;
        const dop = fadeBell(t, dIn0, dIn1, dOut0, dOut1);
        if (dop > 0.01) {
          const y1 = H * (parseFloat(it.dedication.top || '5.4%') / 100);
          const y2 = y1 + dedFont1 * 1.48;
          const dOut = t > dOut0 ? smooth(1 - (t - dOut0) / Math.max(1e-4, dOut1 - dOut0)) : 1;
          const dShadows = [{ color: 'rgba(4,8,26,0.96)', blur: 18, oy: 2 }, { color: 'rgba(255,222,140,0.44)', blur: 22, oy: 0 }];
          const dc1 = Array.from(it.dedication.title || '').map((c) => (c === ' ' ? '\u00A0' : c));
          const dc2 = Array.from(it.dedication.subtitle || '').map((c) => (c === ' ' ? '\u00A0' : c));

          ctx.font = `600 ${dedFont1}px ${dedStack}`;
          drawTimedLine2D(ctx, dc1, W * 0.5, y1, dedFont1 * 0.20, '#fff1c4', dShadows, t - dIn0, 0.045, 0.42, dOut * dop, kScale);
          ctx.font = `500 ${dedFont2}px ${dedStack}`;
          drawTimedLine2D(ctx, dc2, W * 0.5, y2, dedFont2 * 0.24, '#f5d996', dShadows, t - (dIn0 + 0.55), 0.026, 0.38, dOut * dop, kScale);
        }
      }
    }
    ctx.restore();
  };

  const getActiveSkyEl = () => items.find((it) => it.skyEl.style.display !== 'none')?.skyEl || null;
  const getActiveDedicationEl = () => items.find((it) => it.dedEl && it.dedEl.style.display !== 'none')?.dedEl || null;

  return {
    getMode: () => mode,
    setMode: (m) => { mode = m === 'off' ? 'off' : 'sky'; },
    update,
    drawToCanvas2D,
    getActiveSkyEl,
    getActiveDedicationEl,
  };
}

export function createPoemController(THREE, scene, opts = {}) {
  const {
    line1 = DEFAULT_LINE_1,
    line2 = DEFAULT_LINE_2,
    skyTop = '8.8%',
    skyWindow = [2.90, 3.80, 9.85, 10.65],
  } = typeof opts === 'number' ? {} : opts;

  return createDualPoemController(THREE, scene, [{ line1, line2, skyTop, skyWindow }]);
}
