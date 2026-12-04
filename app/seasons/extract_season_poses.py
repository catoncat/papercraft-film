#!/usr/bin/env python3
"""Pixel-locked season character pose extractor, verifier, and contact-sheet builder."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SEASONS = {
    "summer": {"names": ["summer_bench_1_idle", "summer_bench_2_listen", "summer_bench_3_share", "summer_bench_4_laugh"],
               "anchor_mode": "bench", "anchor_bottom_frac": 0.28, "sheet": "summer_sheet.jpg"},
    "autumn": {"names": ["autumn_1_watch", "autumn_2_catch", "autumn_3_share", "autumn_4_keep"],
               "anchor_mode": "standing", "anchor_bottom_frac": 0.22, "sheet": "autumn_sheet.jpg"},
    "winter": {"names": ["winter_1_arrive", "winter_2_light_tree", "winter_3_wonder", "winter_4_finale"],
               "anchor_mode": "standing", "anchor_bottom_frac": 0.22, "sheet": "winter_sheet.jpg"},
}


def label_components(mask_bool: np.ndarray) -> np.ndarray:
    """4-connected run-length union-find in pure NumPy/Python (zero scipy)."""
    h, _ = mask_bool.shape
    parent, labels, next_lbl = [0], np.zeros(mask_bool.shape, dtype=np.int32), 1

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> int:
        ra, rb = find(a), find(b)
        if ra != rb:
            if ra < rb: parent[rb] = ra
            else: parent[ra] = rb
        return min(ra, rb)

    prev_runs: list[tuple[int, int, int]] = []
    for y in range(h):
        row = mask_bool[y]
        if not np.any(row):
            prev_runs = []
            continue
        diff = np.flatnonzero(np.concatenate(([False], row, [False]))[1:] != np.concatenate(([False], row, [False]))[:-1])
        cur_runs, p_idx = [], 0
        for i in range(0, len(diff), 2):
            x0, x1 = int(diff[i]), int(diff[i + 1])
            while p_idx < len(prev_runs) and prev_runs[p_idx][1] <= x0:
                p_idx += 1
            lbl, k = 0, p_idx
            while k < len(prev_runs) and prev_runs[k][0] < x1:
                lbl = find(prev_runs[k][2]) if lbl == 0 else union(lbl, prev_runs[k][2])
                k += 1
            if lbl == 0:
                lbl = next_lbl
                parent.append(lbl)
                next_lbl += 1
            labels[y, x0:x1] = lbl
            cur_runs.append((x0, x1, lbl))
        prev_runs = cur_runs
    return labels if next_lbl == 1 else np.array([find(i) for i in range(next_lbl)], dtype=np.int32)[labels]


def grow(mask_bool: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return mask_bool.copy()
    return np.asarray(Image.fromarray(mask_bool.astype(np.uint8) * 255, mode="L").filter(ImageFilter.MaxFilter(size=radius * 2 + 1))) > 0


def bleed(values: np.ndarray, filled: np.ndarray, iters: int) -> np.ndarray:
    v, f = (values if values.ndim == 3 else values[:, :, None]), filled.copy()
    for _ in range(iters):
        vp, fp = np.pad(v * f[:, :, None], ((1, 1), (1, 1), (0, 0))), np.pad(f, 1).astype(np.float32)
        acc = vp[:-2, 1:-1] + vp[2:, 1:-1] + vp[1:-1, :-2] + vp[1:-1, 2:]
        cnt = fp[:-2, 1:-1] + fp[2:, 1:-1] + fp[1:-1, :-2] + fp[1:-1, 2:]
        new = (~f) & (cnt > 0)
        if not np.any(new):
            break
        v[new] = acc[new] / cnt[new][:, None]
        f = f | new
    return f


def detect_corner_magenta(rgb: np.ndarray) -> tuple[float, float, float]:
    h, w = rgb.shape[:2]
    p = min(8, max(2, min(h, w) // 16))
    patches = np.concatenate([rgb[:p, :p].reshape(-1, 3), rgb[:p, -p:].reshape(-1, 3), rgb[-p:, :p].reshape(-1, 3), rgb[-p:, -p:].reshape(-1, 3)], axis=0)
    r, g, b = (float(v) for v in np.median(patches, axis=0))
    return (r, g, b) if (r > 170 and b > 170 and g < min(r, b) - 70) else (255.0, 0.0, 255.0)


def magenta_distance(rgb: np.ndarray, key_rgb: tuple[float, float, float]) -> np.ndarray:
    kr, kg, kb = key_rgb
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    euclid = np.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2)
    dom = np.minimum(r, b) - g
    chroma = np.where(dom > 35.0, np.maximum(0.0, 255.0 - dom) * 0.55 + np.abs(r - b) * 0.45, 255.0)
    return np.minimum(euclid, chroma)


def normalize_resolution(im: Image.Image, target_wh: tuple[int, int], name: str) -> Image.Image:
    w1, h1 = target_wh
    wi, hi = im.size
    if (wi, hi) == (w1, h1):
        return im
    ar_diff = abs((wi / max(1, hi)) - (w1 / max(1, h1))) / max(1e-6, w1 / max(1, h1))
    if ar_diff <= 0.015:
        print(f"  [warn] {name}: normalized aspect-matched {wi}x{hi} -> {w1}x{h1}", file=sys.stderr)
        return im.resize((w1, h1), Image.Resampling.BICUBIC)
    scaled_w = max(1, round(wi * (h1 / max(1, hi))))
    resized = im.resize((scaled_w, h1), Image.Resampling.BICUBIC)
    bg_rgb = tuple(int(round(v)) for v in detect_corner_magenta(np.asarray(resized, dtype=np.float32)))
    canvas = Image.new("RGB", (w1, h1), bg_rgb)
    if scaled_w <= w1:
        canvas.paste(resized, ((w1 - scaled_w) // 2, 0))
    else:
        cx0 = (scaled_w - w1) // 2
        canvas.paste(resized.crop((cx0, 0, cx0 + w1, h1)), (0, 0))
    print(f"  [warn] {name}: aspect diff {ar_diff:.3f}, normalized {wi}x{hi} -> {w1}x{h1}", file=sys.stderr)
    return canvas


def extract_rgba(im_rgb: Image.Image) -> np.ndarray:
    rgb = np.asarray(im_rgb.convert("RGB"), dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mag_excess = np.minimum(r, b) - g
    key_rgb = detect_corner_magenta(rgb)
    dist = magenta_distance(rgb, key_rgb)
    bg_seed = ((dist <= 72.0) & (mag_excess > 60.0) & (r > 135.0) & (b > 135.0)) | (
        (mag_excess > 60.0) & (r > 100.0) & (b > 95.0) & (g < 85.0) & (np.abs(r - b) < 40.0)
    )

    h, w = bg_seed.shape
    pad = np.ones((h + 2, w + 2), dtype=bool)
    pad[1:-1, 1:-1] = bg_seed
    ext_labels = label_components(pad)
    exterior_bg = ext_labels[1:-1, 1:-1] == ext_labels[0, 0]

    strict_core = (r > 180.0) & (b > 180.0) & (g < 85.0) & (mag_excess > 115.0) & (np.abs(r - b) < 60.0)
    cand_holes = bg_seed & ~exterior_bg
    accepted_holes = np.zeros_like(cand_holes)
    if np.any(cand_holes):
        hole_labels = label_components(cand_holes)
        flat_l = hole_labels.ravel()
        idx = np.flatnonzero(flat_l)
        lab = flat_l[idx]
        order = np.argsort(lab, kind="stable")
        lab, idx = lab[order], idx[order]
        starts = np.concatenate(([0], np.flatnonzero(np.diff(lab)) + 1))
        ends = np.concatenate((starts[1:], [len(lab)]))
        fc, fme, fr, fg, fb = strict_core.ravel(), mag_excess.ravel(), r.ravel(), g.ravel(), b.ravel()
        keep_lut = np.zeros(int(lab[-1]) + 1, dtype=bool)
        for s, e in zip(starts, ends):
            pix, area = idx[s:e], e - s
            core_cnt, med_me = int(fc[pix].sum()), float(np.median(fme[pix]))
            pinhole = (area <= 120 and float(fme[pix].max()) > 70.0 and med_me > 58.0
                       and float(np.median(fg[pix])) < 85.0 and float(np.median(np.abs(fr[pix] - fb[pix]))) < 35.0)
            if (area >= 9 and core_cnt >= 9 and core_cnt / area >= 0.30 and med_me > 95.0) or pinhole:
                keep_lut[int(lab[s])] = True
        accepted_holes = keep_lut[hole_labels]

    hard_bg = exterior_bg | accepted_holes
    fringe, key = grow(hard_bg, 3) & ~hard_bg, np.array(key_rgb, dtype=np.float32)
    ramp = np.clip((dist - 72.0 * 0.72) / (72.0 * 0.56), 0.0, 1.0)
    axis = (key - key.mean()) / max(1e-6, float(np.linalg.norm(key - key.mean())))
    held, k_key, solid = rgb @ axis.astype(np.float32), float(key @ axis), ~hard_bg & ~fringe
    k_piece = np.where(solid, held, 0.0).astype(np.float32)
    known = bleed(k_piece, solid, 5)
    span = k_piece - k_key
    sure = known & (np.abs(span) > 55.0)
    a_unmix = np.where(sure, np.clip((held - k_key) / np.where(sure, span, 1.0), 0.0, 1.0), ramp)
    alpha = np.where(hard_bg, 0.0, 1.0).astype(np.float32)
    alpha[fringe] = a_unmix[fringe]
    alpha[fringe & (mag_excess >= 115.0) & (r > 170.0) & (b > 170.0) & (g < 95.0)] = 0.0
    out_rgb, mix = rgb.copy(), fringe & (alpha > 0.0) & (alpha < 1.0)
    if np.any(mix):
        am = np.maximum(alpha[mix], 0.2)[:, None]
        out_rgb[mix] = np.clip((rgb[mix] - (1.0 - am) * key) / am, 0.0, 255.0)

    alpha_u8 = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8)
    alpha_u8[alpha_u8 < 20] = 0
    fringe_alpha = grow(alpha_u8 < 220, 3) & (alpha_u8 > 0)
    rr, gg, bb = out_rgb[:, :, 0], out_rgb[:, :, 1], out_rgb[:, :, 2]
    spill = fringe_alpha & ((np.minimum(rr, bb) - gg) > 10.0)
    if np.any(spill):
        cap = gg + 8.0
        excess = np.maximum(0.0, np.minimum(rr, bb) - cap)
        rr = np.where(spill & (rr > cap), np.minimum(cap + 8.0, np.maximum(cap, rr - excess * 0.9)), rr)
        bb = np.where(spill, np.minimum(bb, cap), bb)
        out_rgb = np.stack([rr, gg, bb], axis=2)

    fg_labels = label_components(alpha_u8 > 24)
    keep_fg = np.bincount(fg_labels.ravel()) >= 80
    keep_fg[0] = False
    alpha_u8[~keep_fg[fg_labels]] = 0
    return np.dstack([np.clip(np.round(out_rgb), 0, 255).astype(np.uint8), alpha_u8])


def tight_bbox(mask: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        raise RuntimeError("Empty foreground mask.")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def build_anchor_mask(alpha: np.ndarray, anchor_mode: str, bottom_frac: float) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    solid = alpha >= 128
    fx0, fy0, fx1, fy1 = tight_bbox(solid)
    fh, fw = fy1 - fy0, fx1 - fx0
    anchor = np.zeros_like(solid)
    by0 = max(fy0, fy1 - max(1, int(round(bottom_frac * fh))))
    anchor[by0:fy1, fx0:fx1] = solid[by0:fy1, fx0:fx1]
    if anchor_mode == "bench":
        sw, ay0 = max(1, int(round(0.14 * fw))), fy0 + int(round(0.28 * fh))
        anchor[ay0:fy1, fx0:fx0 + sw] |= solid[ay0:fy1, fx0:fx0 + sw]
        anchor[ay0:fy1, max(fx0, fx1 - sw):fx1] |= solid[ay0:fy1, max(fx0, fx1 - sw):fx1]
    return anchor, (fx0, fy0, fx1, fy1)


def shift_zero_pad(arr: np.ndarray, dx: int, dy: int) -> np.ndarray:
    if dx == 0 and dy == 0:
        return arr.copy()
    h, w = arr.shape[:2]
    out = np.zeros_like(arr)
    sx0, sx1, sy0, sy1 = max(0, -dx), min(w, w - dx), max(0, -dy), min(h, h - dy)
    tx0, tx1, ty0, ty1 = max(0, dx), min(w, w + dx), max(0, dy), min(h, h + dy)
    if sx1 > sx0 and sy1 > sy0:
        out[ty0:ty1, tx0:tx1] = arr[sy0:sy1, sx0:sx1]
    return out


def luma_grad(rgba: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    rgb = rgba[:, :, :3].astype(np.float32)
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    return luma, np.abs(np.diff(luma, axis=1, prepend=luma[:, :1])) + np.abs(np.diff(luma, axis=0, prepend=luma[:1, :]))


def register_to_frame1(
    rgba1: np.ndarray, rgba_i: np.ndarray, anchor_mode: str, bottom_frac: float, allow_scale_fit: bool
) -> tuple[np.ndarray, float]:
    a1_mask, (fx0, fy0, fx1, fy1) = build_anchor_mask(rgba1[:, :, 3], anchor_mode, bottom_frac)
    roi = grow(a1_mask, 12)
    rx0, ry0, rx1, ry1 = tight_bbox(roi)
    roi_sub = roi[ry0:ry1, rx0:rx1]
    a1_roi, g1_roi = (rgba1[ry0:ry1, rx0:rx1, 3] >= 128) & roi_sub, luma_grad(rgba1)[1][ry0:ry1, rx0:rx1]
    by1 = max(fy0, fy1 - max(1, int(round(bottom_frac * (fy1 - fy0)))))
    xs1 = np.nonzero(rgba1[by1:fy1, :, 3] >= 128)[1]
    cx1 = float(xs1.mean()) if len(xs1) else (fx0 + fx1) * 0.5

    def search_best(cand_rgba: np.ndarray) -> tuple[float, int, int, float]:
        ai_solid = cand_rgba[:, :, 3] >= 128
        _, iy0, _, iy1 = tight_bbox(ai_solid)
        byi = max(iy0, iy1 - max(1, int(round(bottom_frac * (iy1 - iy0)))))
        xsi = np.nonzero(ai_solid[byi:iy1, :])[1]
        dx0, dy0 = int(round(cx1 - (float(xsi.mean()) if len(xsi) else cx1))), fy1 - iy1
        gi, (h, w), best = luma_grad(cand_rgba)[1], ai_solid.shape, (1e18, dx0, dy0, 0.0)
        for dy in range(dy0 - 12, dy0 + 13):
            sy0, sy1 = ry0 - dy, ry1 - dy
            if sy1 <= 0 or sy0 >= h: continue
            csy0, csy1 = max(0, sy0), min(h, sy1)
            ty0, ty1 = csy0 - sy0, csy1 - sy0
            for dx in range(dx0 - 16, dx0 + 17):
                sx0, sx1 = rx0 - dx, rx1 - dx
                if sx1 <= 0 or sx0 >= w: continue
                csx0, csx1 = max(0, sx0), min(w, sx1)
                tx0, tx1 = csx0 - sx0, csx1 - sx0
                shifted_roi = np.zeros_like(a1_roi)
                shifted_roi[ty0:ty1, tx0:tx1] = ai_solid[csy0:csy1, csx0:csx1] & roi_sub[ty0:ty1, tx0:tx1]
                inter = a1_roi & shifted_roi
                inter_cnt = int(np.count_nonzero(inter))
                iou = inter_cnt / max(1, int(np.count_nonzero(a1_roi | shifted_roi)))
                edge_l1 = 0.0
                if inter_cnt > 0:
                    sg = np.zeros_like(g1_roi)
                    sg[ty0:ty1, tx0:tx1] = gi[csy0:csy1, csx0:csx1]
                    edge_l1 = float(np.abs(g1_roi[inter] - sg[inter]).mean())
                loss = int(np.count_nonzero(a1_roi ^ shifted_roi)) + 0.02 * edge_l1
                if loss < best[0]:
                    best = (loss, dx, dy, iou)
        return best

    _, dx_opt, dy_opt, best_iou = search_best(rgba_i)
    best_rgba = rgba_i
    if allow_scale_fit and best_iou < 0.90:
        im_i, (h, w) = Image.fromarray(rgba_i, "RGBA"), rgba_i.shape[:2]
        for s in np.arange(0.96, 1.041, 0.005):
            if abs(s - 1.0) < 1e-4: continue
            buf = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            buf.paste(im_i.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.BICUBIC), (round(cx1 * (1.0 - s)), round(fy1 * (1.0 - s))))
            cand = np.asarray(buf, dtype=np.uint8)
            _, sdx, sdy, siou = search_best(cand)
            if siou > best_iou:
                best_iou, dx_opt, dy_opt, best_rgba = siou, sdx, sdy, cand
    return shift_zero_pad(best_rgba, dx_opt, dy_opt), best_iou


def crop_union_and_save(aligned: list[np.ndarray], out_paths: list[Path], pad: int) -> None:
    bboxes = [tight_bbox(arr[:, :, 3] > 0) for arr in aligned]
    solid_y1 = [tight_bbox(arr[:, :, 3] >= 128)[3] for arr in aligned]
    if max(solid_y1) - min(solid_y1) > 3:
        raise RuntimeError(f"Bottom baseline spread {max(solid_y1) - min(solid_y1)}px > 3px: {solid_y1}")
    ux0, uy0, ux1, uy1 = min(b[0] for b in bboxes), min(b[1] for b in bboxes), max(b[2] for b in bboxes), min(solid_y1)
    out_w, out_h, (h0, w0) = (ux1 - ux0) + 2 * pad, (uy1 - uy0) + pad, aligned[0].shape[:2]
    for arr, dst in zip(aligned, out_paths):
        buf = np.zeros((out_h, out_w, 4), dtype=np.uint8)
        sx0, sy0, sx1, sy1 = max(0, ux0), max(0, uy0), min(w0, ux1), min(h0, uy1)
        dx0, dy0 = pad + (sx0 - ux0), pad + (sy0 - uy0)
        buf[dy0:dy0 + (sy1 - sy0), dx0:dx0 + (sx1 - sx0)] = arr[sy0:sy1, sx0:sx1]
        col = buf[:, :, :3].astype(np.float32)
        reached = bleed(col, buf[:, :, 3] > 24, 4)
        col[~reached] = 0.0
        clear = buf[:, :, 3] == 0
        buf[:, :, :3][clear] = np.clip(np.round(col[clear]), 0, 255).astype(np.uint8)
        dst.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(buf, "RGBA").save(dst)


def verify_group(png_paths: list[Path], anchor_mode: str, bottom_frac: float) -> tuple[list[dict], bool]:
    arrays = [np.asarray(Image.open(p).convert("RGBA"), dtype=np.uint8) for p in png_paths]
    h1, w1 = arrays[0].shape[:2]
    a1_mask, _ = build_anchor_mask(arrays[0][:, :, 3], anchor_mode, bottom_frac)
    roi = grow(a1_mask, 12)
    rx0, ry0, rx1, ry1 = tight_bbox(roi)
    roi_sub = roi[ry0:ry1, rx0:rx1]
    a1_roi = (arrays[0][ry0:ry1, rx0:rx1, 3] >= 128) & roi_sub
    l1_roi, y1_ref = luma_grad(arrays[0])[0][ry0:ry1, rx0:rx1], tight_bbox(arrays[0][:, :, 3] >= 128)[3]
    metrics, ok = [], True
    for idx, (p, arr) in enumerate(zip(png_paths, arrays)):
        h, w = arr.shape[:2]
        alpha, rgb = arr[:, :, 3], arr[:, :, :3].astype(np.float32)
        r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
        me = np.minimum(r, b) - g
        nz_y, sol_y = np.nonzero(alpha > 0)[0], np.nonzero(alpha >= 128)[0]
        gap_nz, gap_sol = (int((h - 1) - nz_y.max()) if len(nz_y) else h), (int((h - 1) - sol_y.max()) if len(sol_y) else h)
        res_mag = int(np.count_nonzero((alpha > 0) & (r > 170) & (b > 170) & (g < 95) & (me > 105)))
        soft_mag = int(np.count_nonzero((alpha > 0) & (r > 150) & (b > 150) & (me > 75)))
        max_me = float(me[alpha > 0].max()) if np.any(alpha > 0) else 0.0
        dx_s, dy_s, sdx, sdy, iou, ydiff = 0, 0, 0.0, 0.0, 1.0, 0
        if idx > 0 and (w, h) == (w1, h1):
            ai_full, luma_i = arr[:, :, 3] >= 128, luma_grad(arr)[0]
            best_xor, ssd = 10**9, np.zeros((3, 3), dtype=np.float64)
            for dy in range(-8, 9):
                for dx in range(-8, 9):
                    sh = shift_zero_pad(ai_full, dx, dy)[ry0:ry1, rx0:rx1] & roi_sub
                    xc = int(np.count_nonzero(a1_roi ^ sh))
                    if xc < best_xor or (xc == best_xor and abs(dx) + abs(dy) < abs(dx_s) + abs(dy_s)):
                        best_xor, dx_s, dy_s = xc, dx, dy
                    if -1 <= dy <= 1 and -1 <= dx <= 1:
                        sl = shift_zero_pad(luma_i, dx, dy)[ry0:ry1, rx0:rx1]
                        ov = a1_roi & sh
                        ssd[dy + 1, dx + 1] = float(np.mean((l1_roi[ov] - sl[ov]) ** 2)) if np.any(ov) else 1e9
            sh0 = ai_full[ry0:ry1, rx0:rx1] & roi_sub
            iou = float(np.count_nonzero(a1_roi & sh0) / max(1, np.count_nonzero(a1_roi | sh0)))
            ydiff = int(tight_bbox(ai_full)[3] - y1_ref)
            den_x, den_y = 2.0 * (ssd[1, 0] - 2 * ssd[1, 1] + ssd[1, 2]), 2.0 * (ssd[0, 1] - 2 * ssd[1, 1] + ssd[2, 1])
            if abs(den_x) > 1e-6: sdx = float(np.clip((ssd[1, 0] - ssd[1, 2]) / den_x, -0.5, 0.5))
            if abs(den_y) > 1e-6: sdy = float(np.clip((ssd[0, 1] - ssd[2, 1]) / den_y, -0.5, 0.5))
        elif (w, h) != (w1, h1):
            ok = False
        if gap_nz != 0 or gap_sol != 0 or res_mag != 0 or (dx_s, dy_s) != (0, 0):
            ok = False
        if iou < 0.90:
            print(f"  [warn] {p.name}: anchor_iou={iou:.3f} < 0.90", file=sys.stderr)
        metrics.append({"name": p.name, "width": w, "height": h, "bottom_gap_nz": gap_nz, "bottom_gap_solid": gap_sol,
                        "residual_magenta_px": res_mag, "soft_magenta_px": soft_mag, "max_mag_excess": round(max_me, 2),
                        "dx_shift": dx_s, "dy_shift": dy_s, "subpx_dx": round(sdx, 3), "subpx_dy": round(sdy, 3),
                        "anchor_iou": round(iou, 4), "ymax_diff_px": ydiff})
    return metrics, ok


def build_contact_sheet(png_paths: list[Path], metrics: list[dict], out_jpg: Path) -> None:
    cell_w, img_h, footer_h = 520, 460, 64
    cell_h, w_all = img_h + footer_h, len(png_paths) * 520
    yy, xx = np.indices((cell_h, w_all))
    chk = (((xx // 16) + (yy // 16)) % 2 == 0)
    bg = np.where(chk[:, :, None], np.array([230, 223, 209], dtype=np.uint8), np.array([216, 207, 190], dtype=np.uint8))
    canvas = Image.fromarray(bg, mode="RGB").convert("RGBA")
    draw, font, im0 = ImageDraw.Draw(canvas), ImageFont.load_default(size=15), Image.open(png_paths[0])
    scale = min((cell_w - 36) / im0.width, (img_h - 28) / im0.height)
    nw, nh, base_y = max(1, int(round(im0.width * scale))), max(1, int(round(im0.height * scale))), img_h - 14
    for idx, (p, m) in enumerate(zip(png_paths, metrics)):
        im = Image.open(p).convert("RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        x0 = idx * cell_w
        canvas.alpha_composite(im, (x0 + (cell_w - nw) // 2, base_y - nh))
        draw.rectangle([x0, img_h, x0 + cell_w - 1, cell_h - 1], fill=(42, 33, 25, 240))
        l2 = f"{m['width']}x{m['height']} | gap={m['bottom_gap_solid']} | mag={m['residual_magenta_px']} | shift=({m['dx_shift']},{m['dy_shift']})px | IoU={m['anchor_iou']:.3f}"
        draw.text((x0 + 12, img_h + 10), m["name"], fill=(252, 244, 226, 255), font=font)
        draw.text((x0 + 12, img_h + 34), l2, fill=(224, 206, 178, 255), font=font)
        if idx > 0: draw.line([x0, 0, x0, cell_h], fill=(95, 76, 58, 120), width=1)
    draw.line([0, base_y, w_all, base_y], fill=(200, 90, 50, 235), width=2)
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_jpg, quality=93)


def resolve_raw(raw_dir: Path, name: str) -> Path:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        cand = raw_dir / f"{name}{ext}"
        if cand.exists(): return cand
    raise FileNotFoundError(f"Raw pose not found for {name} in {raw_dir}")


def run_season(season: str, args: argparse.Namespace) -> tuple[dict, bool]:
    cfg, out_paths = SEASONS[season], [args.out_dir / f"{n}.png" for n in SEASONS[season]["names"]]
    if not args.verify_only:
        raw_paths = [resolve_raw(args.raw_dir, n) for n in cfg["names"]]
        im1 = Image.open(raw_paths[0]).convert("RGB")
        rgba1 = extract_rgba(im1)
        aligned = [rgba1] + [
            register_to_frame1(rgba1, extract_rgba(normalize_resolution(Image.open(rp).convert("RGB"), im1.size, n)),
                               cfg["anchor_mode"], cfg["anchor_bottom_frac"], args.allow_scale_fit)[0]
            for n, rp in zip(cfg["names"][1:], raw_paths[1:])
        ]
        crop_union_and_save(aligned, out_paths, args.pad)
    metrics, ok = verify_group(out_paths, cfg["anchor_mode"], cfg["anchor_bottom_frac"])
    sheet_path = args.out_dir / cfg["sheet"]
    build_contact_sheet(out_paths, metrics, sheet_path)
    print(f"\n[{season.upper()}] gate={'PASS' if ok else 'FAIL'} -> {sheet_path}")
    for m in metrics:
        print(f"  {m['name']:26s} {m['width']}x{m['height']} gap_nz={m['bottom_gap_nz']} gap_sol={m['bottom_gap_solid']} "
              f"mag={m['residual_magenta_px']} shift=({m['dx_shift']},{m['dy_shift']}) subpx=({m['subpx_dx']:+.3f},{m['subpx_dy']:+.3f}) IoU={m['anchor_iou']:.4f}")
    return {"gate_ok": ok, "sheet": str(sheet_path), "frames": metrics}, ok


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--season", choices=["summer", "autumn", "winter", "all"], default="all")
    ap.add_argument("--raw-dir", type=Path, default=ROOT / "frames/raw_poses")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "assets/poses")
    ap.add_argument("--pad", type=int, default=6)
    ap.add_argument("--verify-only", action="store_true")
    ap.add_argument("--allow-scale-fit", action="store_true")
    ap.add_argument("--json-out", type=Path, default=None)
    args = ap.parse_args()
    targets, report, all_ok = (["summer", "autumn", "winter"] if args.season == "all" else [args.season]), {}, True
    for s in targets:
        res, ok = run_season(s, args)
        report[s], all_ok = res, all_ok and ok
    if args.json_out:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
