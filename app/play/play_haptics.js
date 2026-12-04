// papercraft_film / play / play_haptics.js
// Unified Mobile Haptics: iPhone iOS 17.4+ Safari Taptic Engine (`<input type="checkbox" switch>`) + Android `navigator.vibrate`.

export function createPlayHaptics() {
  const hasVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  let switchLabel = null;
  let enabled = true;
  let lastPulseAt = 0;

  // iOS 17.4+ Safari fires a genuine Taptic Engine light tap when a hidden native `switch` checkbox label is clicked inside a user gesture!
  const ensureIOSSwitch = () => {
    if (!isIOS || switchLabel || typeof document === 'undefined') return;
    const id = 'play-ios-haptic-switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = id;
    input.setAttribute('switch', '');
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;
    Object.assign(input.style, {
      position: 'fixed', left: '-9999px', top: '-9999px', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none',
    });
    const label = document.createElement('label');
    label.htmlFor = id;
    label.setAttribute('aria-hidden', 'true');
    Object.assign(label.style, {
      position: 'fixed', left: '-9999px', top: '-9999px', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none',
    });
    document.body.append(input, label);
    switchLabel = label;
  };

  const pulseIOS = () => {
    ensureIOSSwitch();
    if (!switchLabel) return;
    try { switchLabel.click(); } catch { /* silent fallback */ }
  };

  const fire = (pattern = 12, minGapMs = 45) => {
    if (!enabled) return;
    const now = performance.now();
    if (now - lastPulseAt < minGapMs) return;
    lastPulseAt = now;
    if (hasVibrate) {
      try { navigator.vibrate(pattern); } catch { /* silent fallback */ }
      return;
    }
    if (isIOS) pulseIOS();
  };

  const fireBurstIOS = (delays) => {
    if (!enabled || !isIOS || hasVibrate) return;
    for (const ms of delays) {
      if (ms === 0) pulseIOS();
      else setTimeout(pulseIOS, ms);
    }
  };

  return {
    setEnabled: (v) => { enabled = !!v; },
    isSupported: () => hasVibrate || isIOS,
    tap: () => fire(10, 40),
    launch: () => (hasVibrate ? fire([12, 22, 26], 80) : fireBurstIOS([0, 48])),
    chime: () => fire(12, 50),
    roll: () => (hasVibrate ? fire([10, 18, 14, 18, 22], 120) : fireBurstIOS([0, 55, 115])),
    whale: () => (hasVibrate ? fire([18, 30, 32], 180) : fireBurstIOS([0, 70])),
    holdTick: () => fire(8, 150),
    finale: () => (hasVibrate ? fire([16, 36, 22, 36, 48], 200) : fireBurstIOS([0, 65, 140, 220])),
  };
}
