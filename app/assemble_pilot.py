#!/usr/bin/env python3
"""Hot-Swap Puppet Slot Extractor + Cotton-Paper Poem Bookmark Renderer + 2-Chapter Page-Turn Pilot Assembler.

Usage:
  1. Extract & auto-anchor head/body slots + generate 2D puppet inspection sheet:
     uv run --with numpy --with pillow python3 papercraft_film/assemble_pilot.py --extract-slots \
       --sister-head <path> --brother-head <path> --bodies <path>
  2. Render Ch1 + Ch2 1080p clips, overlay handcrafted cotton-paper poem bookmarks, and assemble Page-Turn Wipe MP4:
     uv run --with numpy --with pillow --with playwright python3 papercraft_film/assemble_pilot.py --render
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
SLOTS = ROOT / "assets/slots"
FRAMES = ROOT / "frames"
EXPORTS = ROOT.parent / "exports"
TOOLS = ROOT / "tools"


def clean_cutout_rgba(path: Path, trim_bottom_flush: bool) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    arr = np.array(im, dtype=np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    mag_pocket = (r > 135) & (b > 135) & (np.minimum(r, b) - g > 40)
    a[mag_pocket] = 0.0
    fringe = (a > 0) & (np.minimum(r, b) - g > 16)
    cap = g + 10.0
    r[fringe] = np.minimum(r[fringe], cap[fringe] + 12.0)
    b[fringe] = np.minimum(b[fringe], cap[fringe])
    arr[:, :, 0], arr[:, :, 2], arr[:, :, 3] = r, b, a
    cleaned = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    bbox = cleaned.getchannel("A").getbbox()
    if not bbox:
        raise RuntimeError(f"Empty alpha in {path}")
    w, h = cleaned.size
    y1 = bbox[3] if trim_bottom_flush else min(h, bbox[3] + 4)
    cropped = cleaned.crop((max(0, bbox[0] - 4), max(0, bbox[1] - 4), min(w, bbox[2] + 4), y1))
    cropped.save(path)
    return cropped


def detect_neck_anchor(body_im: Image.Image, body_height_units: float) -> tuple[float, float]:
    """Auto-detect the neck tab's horizontal center (world units from card center) and height from alpha top rows."""
    a = np.array(body_im.getchannel("A"))
    h, w = a.shape
    ys = np.flatnonzero(a.max(axis=1) > 128)
    top_y = int(ys[0])
    band_y1 = min(h, top_y + max(6, int(h * 0.055)))
    xs = np.flatnonzero(a[top_y:band_y1, :].max(axis=0) > 128)
    cx_px = float(xs.mean()) if len(xs) else w / 2.0
    ppu = h / body_height_units
    neck_x = (cx_px - w / 2.0) / ppu
    neck_y = (h - (top_y + (band_y1 - top_y) * 0.65)) / ppu
    return round(neck_x, 3), round(neck_y, 3)


def extract_slots(sister_head_src: Path, brother_head_src: Path, bodies_src: Path) -> None:
    SLOTS.mkdir(parents=True, exist_ok=True)
    ext = str(TOOLS / "extract_cutouts.py")
    subprocess.run([sys.executable, ext, str(sister_head_src), "--out", str(SLOTS), "--key", "magenta", "--tol", "72", "--despill", "3", "--pad", "4", "--names", "sister_head"], check=True)
    subprocess.run([sys.executable, ext, str(brother_head_src), "--out", str(SLOTS), "--key", "magenta", "--tol", "72", "--despill", "3", "--pad", "4", "--names", "brother_head"], check=True)
    subprocess.run([sys.executable, ext, str(bodies_src), "--out", str(SLOTS), "--key", "magenta", "--tol", "72", "--despill", "3", "--pad", "4", "--names", "sister_body,brother_body"], check=True)

    sh_im = clean_cutout_rgba(SLOTS / "sister_head.png", trim_bottom_flush=False)
    bh_im = clean_cutout_rgba(SLOTS / "brother_head.png", trim_bottom_flush=False)
    sb_im = clean_cutout_rgba(SLOTS / "sister_body.png", trim_bottom_flush=True)
    bb_im = clean_cutout_rgba(SLOTS / "brother_body.png", trim_bottom_flush=True)

    sis_body_h, bro_body_h = 4.45, 4.05
    sis_nx, sis_ny = detect_neck_anchor(sb_im, sis_body_h)
    bro_nx, bro_ny = detect_neck_anchor(bb_im, bro_body_h)

    manifest = {
        "sister": {
            "head": "sister_head.png",
            "body": "sister_body.png",
            "bodyHeight": sis_body_h,
            "headHeight": 2.22,
            "neckX": sis_nx,
            "neckY": sis_ny,
        },
        "brother": {
            "head": "brother_head.png",
            "body": "brother_body.png",
            "bodyHeight": bro_body_h,
            "headHeight": 1.98,
            "neckX": bro_nx,
            "neckY": bro_ny,
        },
    }
    (SLOTS / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    # Build 2D assembled paper-doll inspection sheet so we visually verify Head+Body fit before 3D render!
    canvas = Image.new("RGBA", (1400, 900), (244, 236, 214, 255))
    PPU = 115

    def paste_puppet(spec: dict, b_im: Image.Image, h_im: Image.Image, center_x: int) -> None:
        base_y = 820
        bw = int(round(spec["bodyHeight"] * (b_im.width / b_im.height) * PPU))
        bh = int(round(spec["bodyHeight"] * PPU))
        b_res = b_im.resize((bw, bh), Image.Resampling.LANCZOS)
        canvas.alpha_composite(b_res, (center_x - bw // 2, base_y - bh))

        hw = int(round(spec["headHeight"] * (h_im.width / h_im.height) * PPU))
        hh = int(round(spec["headHeight"] * PPU))
        h_res = h_im.resize((hw, hh), Image.Resampling.LANCZOS)
        hx = int(round(center_x + spec["neckX"] * PPU - hw / 2))
        hy = int(round(base_y - (spec["neckY"] - spec["headHeight"] * 0.18) * PPU - hh))
        canvas.alpha_composite(h_res, (hx, hy))

    paste_puppet(manifest["sister"], sb_im, sh_im, 450)
    paste_puppet(manifest["brother"], bb_im, bh_im, 950)
    preview_out = SLOTS / "slots_assembled_preview.png"
    canvas.save(preview_out)
    print(f"Saved manifest.json and assembled puppet preview -> {preview_out}")


def pick_serif_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Songti.ttc",
        "/System/Library/Fonts/Supplemental/Kaiti.ttc",
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/STHeiti Light.ttc",
    ]
    for c in candidates:
        if Path(c).exists():
            try:
                return ImageFont.truetype(c, size=size, index=0)
            except Exception:
                continue
    return ImageFont.load_default()


def render_poem_bookmark(line1: str, line2: str, badge: str, out_png: Path) -> None:
    """Render a 1920x1080 transparent RGBA overlay with a tactile die-cut cotton-paper bookmark in bottom-left."""
    S = 2  # 2x supersampling for crisp serif print & smooth curved card edge
    W, H = 1920 * S, 1080 * S
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    card_x, card_y = 66 * S, 868 * S
    card_w, card_h = 660 * S, 146 * S
    rad = 14 * S

    # Soft warm paper shadow
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rounded_rectangle([card_x + 5 * S, card_y + 8 * S, card_x + card_w + 5 * S, card_y + card_h + 8 * S], radius=rad, fill=(58, 36, 14, 76))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=9 * S))
    img.alpha_composite(sh)

    d = ImageDraw.Draw(img)
    # Outer dark-umber die-cut cardstock rim + pale lit inner lip + cream cotton-paper body
    d.rounded_rectangle([card_x, card_y, card_x + card_w, card_y + card_h], radius=rad, fill=(250, 243, 224, 244), outline=(74, 48, 24, 235), width=3 * S)
    d.rounded_rectangle([card_x + 4 * S, card_y + 4 * S, card_x + card_w - 4 * S, card_y + card_h - 4 * S], radius=rad - 3 * S, outline=(255, 250, 236, 210), width=2 * S)
    # Subtle stitched inner frame & left chapter tag accent
    d.line([(card_x + 68 * S, card_y + 22 * S), (card_x + 68 * S, card_y + card_h - 22 * S)], fill=(185, 156, 112, 160), width=2 * S)

    f_badge = pick_serif_font(22 * S)
    f_poem = pick_serif_font(27 * S)
    d.text((card_x + 24 * S, card_y + 54 * S), badge, font=f_badge, fill=(168, 102, 46, 245))
    d.text((card_x + 88 * S, card_y + 30 * S), line1, font=f_poem, fill=(58, 38, 20, 248))
    d.text((card_x + 88 * S, card_y + 80 * S), line2, font=f_poem, fill=(78, 54, 30, 238))

    out = img.resize((1920, 1080), Image.Resampling.LANCZOS)
    out.save(out_png)


def render_pilot(skip_ch1: bool = False) -> None:
    FRAMES.mkdir(parents=True, exist_ok=True)
    EXPORTS.mkdir(parents=True, exist_ok=True)
    cap = str(TOOLS / "capture.py")

    # 1. Capture Chapter 1 (6.0s, folds flat at 5.15s) & Chapter 2 (6.2s, unfolds at 0.30s) with paper foley stems!
    if not skip_ch1 or not (FRAMES / "ch1_raw.mp4").exists():
        subprocess.run([sys.executable, cap, str(ROOT), "--page", "ch1.html", "ch1_still:time=3.8", "ch1_raw:timeline=6.0,30", "--size", "1080p", "--audio", "--out", str(FRAMES)], check=True)
    subprocess.run([sys.executable, cap, str(ROOT), "--page", "ch2.html", "ch2_still:time=4.4", "ch2_raw:timeline=6.2,30", "--size", "1080p", "--audio", "--out", str(FRAMES)], check=True)

    # 2. Render continuous 11.65s Felt-Piano + Harp + Bell soundtrack across the Page-Turn seam in headless Chrome!
    from playwright.sync_api import sync_playwright
    import base64, functools, http.server, threading

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    score_wav = FRAMES / "continuous_score.wav"
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        pg = b.new_page()
        pg.goto(f"http://127.0.0.1:{port}/ch1.html?capture")
        b64 = pg.evaluate("""async () => {
          const { renderScoreOffline } = await import('./lib/paper-music.js');
          const { encodeWav16 } = await import('./lib/paper-sound.js');
          const SCORE = {
            bpm: 76, seed: 2026, gain: 0.56, wet: 0.35, fadeIn: 0.2, fadeOut: 1.3,
            bars: [
              { beats: 4, chord: [55, 59, 62, 66], bass: [[0, 43, 0.22], [2, 50, 0.18]], melody: [[0.5, 71, 0.25], [1.5, 74, 0.27], [2.5, 79, 0.25], [3.5, 74, 0.22]] },
              { beats: 4, chord: [52, 55, 60, 64], bass: [[0, 48, 0.22], [2, 55, 0.18]], melody: [[0.5, 76, 0.25], [1.5, 74, 0.24], [2.5, 71, 0.25], [3.5, 69, 0.21]] },
              { beats: 4, chord: [50, 54, 59, 62], bass: [[0, 40, 0.22], [2, 47, 0.18]], melody: [[0.5, 67, 0.25], [1.5, 71, 0.26], [2.5, 74, 0.28], [3.5, 78, 0.24]] },
              { beats: 4, chord: [48, 55, 59, 62], bass: [[0, 43, 0.23], [2, 50, 0.19]], melody: [[0, 79, 0.26], [1.5, 74, 0.24], [2.5, 71, 0.23], [3.5, 67, 0.22]] }
            ],
            flourishes: [
              { t: 0.88, notes: [67, 71, 74, 79, 83], step: 0.068, vel: 0.14, pan: -0.12 },
              { t: 5.55, notes: [62, 67, 71, 74], step: 0.065, vel: 0.13, pan: 0.15 },
              { t: 6.45, notes: [64, 67, 71, 76, 79], step: 0.068, vel: 0.15, pan: 0.05 }
            ],
            bells: [
              { t: 0.92, midi: 79, vel: 0.1, pan: -0.1, dur: 2.3 },
              { t: 6.48, midi: 83, vel: 0.12, pan: 0.08, dur: 2.8 }
            ]
          };
          const buf = await renderScoreOffline(SCORE, 11.65, { sampleRate: 48000 });
          const wav = encodeWav16(buf);
          let bin = '';
          for (let i = 0; i < wav.length; i += 0x8000) bin += String.fromCharCode(...wav.subarray(i, Math.min(wav.length, i + 0x8000)));
          return btoa(bin);
        }""")
        score_wav.write_bytes(base64.b64decode(b64))
        b.close()

    # 3. Render Cotton-Paper Poem Bookmark PNGs (separated from 3D render — 1s text edits anytime!)
    bm1 = FRAMES / "bookmark_ch1.png"
    bm2 = FRAMES / "bookmark_ch2.png"
    render_poem_bookmark("折一只纸飞机，穿过晴朗的风", "盛夏记得，你们并肩奔跑的午后", "壹", bm1)
    render_poem_bookmark("我们在大树下，藏好一枚星光记号", "无论走多远，回头总有等你的地方", "贰", bm2)

    # 4. Assemble Ch1 -> Page-Turn Wipe (at 5.45s while Ch1 is folded flat & Ch2 is flat!) -> Ch2 + Bookmarks + Audio!
    out_mp4 = EXPORTS / "papercraft_双章翻页转场与诗签_样片_16x9.mp4"
    filter_complex = (
        "[0:v][1:v]xfade=transition=wipeleft:duration=0.55:offset=5.45[v_turn];"
        "[2:v]format=rgba,fade=t=in:st=1.25:d=0.35:alpha=1,fade=t=out:st=4.75:d=0.32:alpha=1[bm1];"
        "[3:v]format=rgba,fade=t=in:st=6.75:d=0.35:alpha=1,fade=t=out:st=10.85:d=0.45:alpha=1[bm2];"
        "[v_turn][bm1]overlay=0:0:eof_action=pass[v1];"
        "[v1][bm2]overlay=0:0:eof_action=pass,format=yuv420p[vout];"
        "[0:a][1:a]acrossfade=d=0.55:c1=tri:c2=tri[apaper];"
        "[apaper]volume=0.85[ap];"
        "[4:a]volume=1.15[am];"
        "[ap][am]amix=inputs=2:duration=longest:dropout_transition=0[aout]"
    )
    subprocess.run([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(FRAMES / "ch1_raw.mp4"),
        "-i", str(FRAMES / "ch2_raw.mp4"),
        "-loop", "1", "-t", "11.65", "-i", str(bm1),
        "-loop", "1", "-t", "11.65", "-i", str(bm2),
        "-i", str(score_wav),
        "-filter_complex", filter_complex,
        "-map", "[vout]", "-map", "[aout]",
        "-c:v", "libx264", "-profile:v", "high", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-t", "11.65", "-movflags", "+faststart",
        str(out_mp4),
    ], check=True)
    print(f"Assembled 2-chapter page-turn pilot -> {out_mp4}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--extract-slots", action="store_true")
    ap.add_argument("--sister-head", type=Path)
    ap.add_argument("--brother-head", type=Path)
    ap.add_argument("--bodies", type=Path)
    ap.add_argument("--render", action="store_true")
    ap.add_argument("--skip-ch1", action="store_true")
    args = ap.parse_args()
    if args.extract_slots:
        extract_slots(args.sister_head, args.brother_head, args.bodies)
    if args.render:
        render_pilot(skip_ch1=args.skip_ch1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
