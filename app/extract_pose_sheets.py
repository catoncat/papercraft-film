#!/usr/bin/env python3
"""2D Connected-Component Pose Extractor + Diegetic 3D Deckle-Edged Cotton-Paper Poem Card Printer."""
from __future__ import annotations

import argparse
from collections import deque
import math
from pathlib import Path
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "assets/poses"


def extract_cc_poses(sheet_path: Path, names: list[str], out_dir: Path, mirror_names: set[str] | None = None) -> list[Path]:
    im = Image.open(sheet_path).convert("RGBA")
    arr = np.array(im, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    mag_excess = np.minimum(r, b) - g
    is_bg = (r > 180) & (b > 180) & (g < 85) & (mag_excess > 115)
    soft_bg = (r > 150) & (b > 150) & (mag_excess > 75)
    alpha = np.where(is_bg, 0.0, np.where(soft_bg, np.clip((115.0 - mag_excess) / 40.0 * 255.0, 0.0, 255.0), 255.0))

    fringe = (alpha > 0) & (mag_excess > 14.0)
    cap = g + 8.0
    r = np.where(fringe, np.minimum(r, cap + 10.0), r)
    b = np.where(fringe, np.minimum(b, cap), b)
    arr[:, :, 0], arr[:, :, 2], arr[:, :, 3] = r, b, alpha
    rgba_u8 = np.clip(arr, 0, 255).astype(np.uint8)

    # Use strict interior mask (alpha > 190, 4-connected) + pinch split if 2 adjacent poses graze by 1-2 anti-aliased pixels!
    fg = alpha > 185
    # If any wide gap still has a 1-2px bridge (e.g. airplane nose tip grazing neighbor's hair), sever columns where fg height <= 12px!
    col_counts = fg.sum(axis=0)
    pinch_cols = (col_counts > 0) & (col_counts <= 14)
    fg[:, pinch_cols] = False
    H, W = fg.shape
    visited = np.zeros_like(fg, dtype=bool)
    comps = []

    ys, xs = np.nonzero(fg)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        q = deque([(sy, sx)])
        visited[sy, sx] = True
        pixels = []
        min_x = max_x = sx
        min_y = max_y = sy
        sum_x = 0.0
        while q:
            cy, cx = q.popleft()
            pixels.append((cy, cx))
            sum_x += cx
            if cx < min_x: min_x = cx
            if cx > max_x: max_x = cx
            if cy < min_y: min_y = cy
            if cy > max_y: max_y = cy
            for ny in (cy - 1, cy, cy + 1):
                if 0 <= ny < H:
                    for nx in (cx - 1, cx, cx + 1):
                        if 0 <= nx < W and not visited[ny, nx] and fg[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
        if len(pixels) >= 800:
            comps.append((len(pixels), sum_x / len(pixels), min_x, min_y, max_x + 1, max_y + 1, pixels))

    comps.sort(key=lambda c: c[0], reverse=True)
    comps = sorted(comps[: len(names)], key=lambda c: c[1])
    if len(comps) != len(names):
        raise RuntimeError(f"Expected {len(names)} components in {sheet_path}, found {len(comps)}")

    out_dir.mkdir(parents=True, exist_ok=True)
    saved: list[Path] = []
    pad = 4
    for (_, _, x0, y0, x1, y1, pixels), name in zip(comps, names):
        py = np.array([p[0] for p in pixels])
        px = np.array([p[1] for p in pixels])
        mask = np.zeros((y1 - y0 + pad * 2, x1 - x0 + pad * 2), dtype=bool)
        mask[py - y0 + pad, px - x0 + pad] = True
        dil = mask.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                dil |= np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
        ry0, rx0 = max(0, y0 - pad), max(0, x0 - pad)
        ry1, rx1 = min(H, y1), min(W, x1 + pad)
        patch = rgba_u8[ry0:ry1, rx0:rx1].copy()
        sub_dil = dil[(ry0 - (y0 - pad)):(ry0 - (y0 - pad)) + patch.shape[0], (rx0 - (x0 - pad)):(rx0 - (x0 - pad)) + patch.shape[1]]
        patch[~sub_dil, 3] = 0
        im_out = Image.fromarray(patch, "RGBA")
        bbox = im_out.getchannel("A").getbbox()
        im_out = im_out.crop((max(0, bbox[0] - 2), max(0, bbox[1] - 2), min(im_out.width, bbox[2] + 2), bbox[3]))
        if mirror_names and name in mirror_names:
            im_out = ImageOps.mirror(im_out)
        dst = out_dir / f"{name}.png"
        im_out.save(dst)
        saved.append(dst)
    return saved


def pick_serif_font(size: int) -> ImageFont.FreeTypeFont:
    for c in [
        "/System/Library/Fonts/Supplemental/Songti.ttc",
        "/System/Library/Fonts/Supplemental/Kaiti.ttc",
        "/System/Library/Fonts/PingFang.ttc",
    ]:
        if Path(c).exists():
            try:
                return ImageFont.truetype(c, size=size, index=0)
            except Exception:
                continue
    return ImageFont.load_default()


def render_3d_poem_card_png(line1: str, line2: str, seal_char: str, out_png: Path) -> None:
    """Render a hand-torn deckle-edge cotton-paper card texture (NO baked shadow — Three.js casts real 3D shadows!)."""
    W, H = 1640, 440
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rnd = random.Random(2026)

    # Organic hand-torn deckle paper outline (flat bottom edge at H-1 so hinge sits flush on the grass!)
    pts: list[tuple[float, float]] = []
    margin_x, top_y = 26, 24
    # Top edge (left -> right) with gentle deckle wave
    for i in range(65):
        u = i / 64.0
        x = margin_x + u * (W - 2 * margin_x)
        y = top_y + math.sin(u * 19.0) * 5.5 + (rnd.random() - 0.5) * 4.5
        pts.append((x, y))
    # Right torn edge (top -> bottom)
    for i in range(1, 22):
        u = i / 21.0
        x = (W - margin_x) + math.sin(u * 11.0 + 1.2) * 6.0 + (rnd.random() - 0.5) * 4.5
        y = top_y + u * (H - 1 - top_y)
        pts.append((x, y))
    # Flush bottom fold edge (right -> left) so it hinges right out of the meadow turf
    pts.append((W - margin_x, H - 1))
    pts.append((margin_x, H - 1))
    # Left torn edge (bottom -> top)
    for i in range(20, 0, -1):
        u = i / 21.0
        x = margin_x + math.sin(u * 12.0 + 0.4) * 6.0 + (rnd.random() - 0.5) * 4.5
        y = top_y + u * (H - 1 - top_y)
        pts.append((x, y))

    # Warm cream handmade cotton-paper body + thin natural deckle umber rim
    d.polygon(pts, fill=(251, 244, 226, 255))
    d.line(pts + [pts[0]], fill=(106, 74, 42, 235), width=7, joint="curve")

    # Subtle debossed letterpress inner frame & pressed dried-leaf motif
    d.rounded_rectangle([62, 58, W - 62, H - 42], radius=12, outline=(198, 172, 132, 155), width=3)

    # Traditional cinnabar-terracotta paper seal stamp on the left
    seal_x, seal_y, seal_s = 104, 156, 108
    d.rounded_rectangle([seal_x, seal_y, seal_x + seal_s, seal_y + seal_s], radius=14, fill=(196, 86, 52, 235))
    d.rounded_rectangle([seal_x + 7, seal_y + 7, seal_x + seal_s - 7, seal_y + seal_s - 7], radius=9, outline=(252, 242, 224, 220), width=3)
    f_seal = pick_serif_font(54)
    d.text((seal_x + 26, seal_y + 22), seal_char, font=f_seal, fill=(253, 246, 232, 250))

    # Warm dark-sepia letterpress Songti poem lines
    f_l1 = pick_serif_font(68)
    f_l2 = pick_serif_font(68)
    d.text((258, 108), line1, font=f_l1, fill=(62, 41, 22, 250))
    d.text((258, 228), line2, font=f_l2, fill=(76, 52, 29, 244))

    out = im.resize((1230, 330), Image.Resampling.LANCZOS)
    out.save(out_png)


def build_contact_sheet(paths: list[Path], out_jpg: Path) -> None:
    cols = 4
    rows = (len(paths) + cols - 1) // cols
    cell_w, cell_h = 360, 480
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (246, 238, 216, 255))
    for idx, p in enumerate(paths):
        im = Image.open(p).convert("RGBA")
        scale = min((cell_w - 40) / im.width, (cell_h - 48) / im.height)
        nw, nh = int(im.width * scale), int(im.height * scale)
        im_r = im.resize((nw, nh), Image.Resampling.LANCZOS)
        cx = (idx % cols) * cell_w + (cell_w - nw) // 2
        cy = (idx // cols) * cell_h + cell_h - 24 - nh
        sheet.alpha_composite(im_r, (cx, cy))
    sheet.convert("RGB").save(out_jpg, quality=93)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--brother-sheet", type=Path, required=True)
    ap.add_argument("--sister-sheet", type=Path, required=True)
    args = ap.parse_args()

    bro_paths = extract_cc_poses(args.brother_sheet, ["bro_cool_aim", "bro_cool_flick", "bro_cool_run", "bro_cool_stroll"], OUT_DIR)
    sis_paths = extract_cc_poses(args.sister_sheet, ["sis_quiet_stand", "sis_quiet_run", "sis_quiet_pass", "sis_quiet_wait"], OUT_DIR)
    render_3d_poem_card_png(
        "天空没有留下翅膀的痕迹",
        "但风知道，你们刚刚并肩飞过",
        "壹",
        OUT_DIR / "poem_act1_card.png",
    )
    contact = OUT_DIR / "poses_v6_contact_sheet.jpg"
    build_contact_sheet(sis_paths + bro_paths, contact)
    print(f"Extracted {len(bro_paths) + len(sis_paths)} v6 poses + poem_act1_card.png -> {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
