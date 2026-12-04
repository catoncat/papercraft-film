// papercraft_film / seasons / film_config.js
// Single-Source-of-Truth Configuration shared by the 4-Season Film (`journey.html`), Mobile Game (`play.html`), and MP4 Exporter.
// Personalization priority: URL query (?sister=...&brother=...) > gitignored `cast.local.json` > desensitized defaults below.

const DEFAULT_CAST = {
  sister: '小星',
  brother: '小愿',
  separator: ' · ',
  dedicationPrefix: '致  ',
  yearLabel: '2026 冬',
};

const DEFAULT_POEMS = {
  spring: {
    label: '春',
    line1: '风吹起少年的第一场远行',
    line2: '幸好身旁，一直有你安静同行',
  },
  summer: {
    label: '夏',
    line1: '把整个夏天装进一只海螺',
    line2: '以后想念童年，就拿出来听一听',
  },
  autumn: {
    label: '秋',
    line1: '秋天从不催促谁快点长大',
    line2: '它只是把阳光，悄悄折进记忆里',
  },
  winter: {
    label: '冬',
    line1: '漫天星辰都在今夜温柔靠拢',
    line2: '愿你们永远自由，永远做彼此的童话',
  },
};

async function loadLocalOverride() {
  if (typeof fetch !== 'function') return {};
  try {
    const resp = await fetch(new URL('./cast.local.json', import.meta.url), { cache: 'no-store' });
    if (!resp.ok) return {};
    const data = await resp.json();
    return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
  } catch {
    return {};
  }
}

function readQueryOverride() {
  if (typeof location === 'undefined') return {};
  const q = new URLSearchParams(location.search);
  const pick = (...keys) => {
    for (const k of keys) {
      const v = q.get(k);
      if (v && v.trim()) return v.trim();
    }
    return '';
  };
  const out = {};
  const noNames = q.get('noname') === '1' || q.get('noNames') === '1';
  if (noNames) out.noNames = true;
  const sister = pick('sister', 'girl');
  const brother = pick('brother', 'boy');
  const title = pick('title');
  const subtitle = pick('subtitle');
  const yearLabel = pick('year');
  const dedicationTitle = pick('dedication');
  if (sister) out.sister = sister;
  if (brother) out.brother = brother;
  if (title) out.title = title;
  if (subtitle) out.subtitle = subtitle;
  if (yearLabel) out.yearLabel = yearLabel;
  if (dedicationTitle) out.dedicationTitle = dedicationTitle;
  return out;
}

function mergePoems(overridePoems) {
  const merged = {};
  for (const [k, base] of Object.entries(DEFAULT_POEMS)) {
    const ext = overridePoems && typeof overridePoems[k] === 'object' ? overridePoems[k] : null;
    merged[k] = ext ? { ...base, ...ext } : { ...base };
  }
  return merged;
}

const localOverride = await loadLocalOverride();
const queryOverride = readQueryOverride();
const merged = { ...DEFAULT_CAST, ...localOverride, ...queryOverride };

const noNames = Boolean(merged.noNames);
const sister = noNames ? '' : String(merged.sister ?? DEFAULT_CAST.sister);
const brother = noNames ? '' : String(merged.brother ?? DEFAULT_CAST.brother);
const separator = merged.separator ?? DEFAULT_CAST.separator;
const dedicationPrefix = merged.dedicationPrefix ?? DEFAULT_CAST.dedicationPrefix;
const yearLabel = String(merged.yearLabel || DEFAULT_CAST.yearLabel);
const hasPair = Boolean(sister || brother);
const pairText = hasPair ? [sister, brother].filter(Boolean).join(separator) : '四季星愿';

export const FILM_CONFIG = {
  title: String(merged.title || '折纸里的童年长路 · 四季星愿'),
  subtitle: String(merged.subtitle || `童年纪念立体绘卷 · ${yearLabel}`),
  cast: {
    noNames,
    sister,
    brother,
    separator,
    dedicationPrefix,
    yearLabel,
    pairText,
  },
  dedication: {
    title: String(merged.dedicationTitle || (hasPair ? `${dedicationPrefix}${pairText}` : '致  闪闪发光的童年')),
    subtitle: String(merged.dedicationSubtitle || `四季星愿 · 童年纪念绘卷 · ${yearLabel}`),
  },
  audio: {
    pianoUrl: String(merged.pianoUrl || './assets/audio/four_seasons_piano.mp3'),
    durationSec: Number(merged.durationSec || 38.00),
  },
  poems: mergePoems(localOverride.poems),
  mp4Presets: {
    share:  { suffix: '分享版', crf: 21, maxrate: '10M', bufsize: '20M', gop: 120, audioBitrate: '192k' },
    master: { suffix: '60fps',  crf: 16, maxrate: null,  bufsize: null,  gop: 30,  audioBitrate: '256k' },
  },
};
