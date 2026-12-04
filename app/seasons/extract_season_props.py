#!/usr/bin/env python3
"""Surreal hero prop sprite-sheet chroma-key extractor, verifier, and contact-sheet builder."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
def _s(name: str, grounded: bool = True, **kw: bool) -> dict: return {"name": name, "grounded": grounded, **kw}
PROPS = {
    "spring": [_s("spring_tulip_tree", cross_center=True), _s("spring_magnolia_tree", cross_center=True), _s("spring_cloud_sailboat", False)],
    "summer": [_s("summer_jellyfish_tree", cross_center=True), _s("summer_coral"), _s("summer_conch"),
               _s("summer_crescent_moon"), _s("summer_flying_fish", False), _s("summer_starfish", False),
               _s("summer_whale", False, optional=True)],
    "autumn": [_s("autumn_rose_tree", cross_center=True), _s("autumn_ginkgo_tree", cross_center=True, optional=True),
               _s("autumn_astrolabe", require_holes=True, optional=True), _s("autumn_hot_air_balloon", False, optional=True),
               _s("autumn_sunset_disc", optional=True), _s("autumn_ginkgo_leaf", False)],
    "winter": [_s("winter_christmas_tree", cross_center=True), _s("winter_gold_gear", False, square_center=True, require_holes=True),
               _s("winter_curtain_left"), _s("winter_curtain_right")],
}


def label_components(mask_bool: np.ndarray) -> np.ndarray:
    """4-connected run-length union-find in pure NumPy/Python (zero scipy)."""
    h, parent, labels, next_lbl = mask_bool.shape[0], [0], np.zeros(mask_bool.shape, dtype=np.int32), 1

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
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
            prev_runs = []; continue
        padded = np.concatenate(([False], row, [False]))
        diff = np.flatnonzero(padded[1:] != padded[:-1])
        cur_runs, p_idx = [], 0
        for i in range(0, len(diff), 2):
            x0, x1 = int(diff[i]), int(diff[i + 1])
            while p_idx < len(prev_runs) and prev_runs[p_idx][1] <= x0: p_idx += 1
            lbl, k = 0, p_idx
            while k < len(prev_runs) and prev_runs[k][0] < x1:
                lbl = find(prev_runs[k][2]) if lbl == 0 else union(lbl, prev_runs[k][2]); k += 1
            if lbl == 0: lbl = next_lbl; parent.append(lbl); next_lbl += 1
            labels[y, x0:x1] = lbl; cur_runs.append((x0, x1, lbl))
        prev_runs = cur_runs
    return labels if next_lbl == 1 else np.array([find(i) for i in range(next_lbl)], dtype=np.int32)[labels]


def grow(mask_bool: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0: return mask_bool.copy()
    return np.asarray(Image.fromarray(mask_bool.astype(np.uint8) * 255, "L").filter(ImageFilter.MaxFilter(radius * 2 + 1))) > 0


def bleed(values: np.ndarray, filled: np.ndarray, iters: int) -> np.ndarray:
    v, f = (values if values.ndim == 3 else values[:, :, None]), filled.copy()
    for _ in range(iters):
        vp, fp = np.pad(v * f[:, :, None], ((1, 1), (1, 1), (0, 0))), np.pad(f, 1).astype(np.float32)
        acc = vp[:-2, 1:-1] + vp[2:, 1:-1] + vp[1:-1, :-2] + vp[1:-1, 2:]
        cnt = fp[:-2, 1:-1] + fp[2:, 1:-1] + fp[1:-1, :-2] + fp[1:-1, 2:]
        new = (~f) & (cnt > 0)
        if not np.any(new): break
        v[new] = acc[new] / cnt[new][:, None]
        f = f | new
    return f


def detect_corner_magenta(rgb: np.ndarray) -> tuple[float, float, float]:
    h, w = rgb.shape[:2]
    p = min(8, max(2, min(h, w) // 16))
    patches = np.concatenate([rgb[:p, :p].reshape(-1, 3), rgb[:p, -p:].reshape(-1, 3),
                              rgb[-p:, :p].reshape(-1, 3), rgb[-p:, -p:].reshape(-1, 3)], axis=0)
    r, g, b = (float(v) for v in np.median(patches, axis=0))
    return (r, g, b) if (r > 170 and b > 170 and g < min(r, b) - 70) else (255.0, 0.0, 255.0)


def magenta_distance(rgb: np.ndarray, key_rgb: tuple[float, float, float]) -> np.ndarray:
    kr, kg, kb = key_rgb
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    euclid = np.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2)
    dom = np.minimum(r, b) - g
    chroma = np.where(dom > 35.0, np.maximum(0.0, 255.0 - dom) * 0.55 + np.abs(r - b) * 0.45, 255.0)
    return np.minimum(euclid, chroma)


def extract_rgba_sheet(im_rgb: Image.Image) -> np.ndarray:
    rgb = np.asarray(im_rgb.convert("RGB"), dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mag_excess, key_rgb = np.minimum(r, b) - g, detect_corner_magenta(rgb)
    dist = magenta_distance(rgb, key_rgb)
    bg_seed = ((dist <= 72.0) & (mag_excess > 60.0) & (r > 135.0) & (b > 135.0)) | (
        (mag_excess > 60.0) & (r > 100.0) & (b > 95.0) & (g < 85.0) & (np.abs(r - b) < 40.0)) | (
        (mag_excess > 72.0) & (r > 195.0) & (b > 190.0) & (np.abs(r - b) < 42.0))
    h, w = bg_seed.shape
    pad = np.ones((h + 2, w + 2), dtype=bool); pad[1:-1, 1:-1] = bg_seed
    ext_labels = label_components(pad)
    exterior_bg = ext_labels[1:-1, 1:-1] == ext_labels[0, 0]
    hole_cand = (~exterior_bg) & (dist <= 74.0) & (mag_excess > 68.0) & (r > 140.0) & (b > 140.0) & (g < 90.0) & (np.abs(r - b) < 48.0)
    strict_core = (r > 175.0) & (b > 175.0) & (g < 85.0) & (mag_excess > 110.0) & (np.abs(r - b) < 48.0)
    accepted_holes = np.zeros_like(hole_cand)
    if np.any(hole_cand):
        hole_labels = label_components(hole_cand)
        flat_l = hole_labels.ravel()
        idx = np.flatnonzero(flat_l); lab = flat_l[idx]
        order = np.argsort(lab, kind="stable"); lab, idx = lab[order], idx[order]
        starts = np.concatenate(([0], np.flatnonzero(np.diff(lab)) + 1)); ends = np.concatenate((starts[1:], [len(lab)]))
        fc, fme, fr, fg, fb = strict_core.ravel(), mag_excess.ravel(), r.ravel(), g.ravel(), b.ravel()
        keep_lut = np.zeros(int(lab[-1]) + 1, dtype=bool)
        for s, e in zip(starts, ends):
            pix, area = idx[s:e], e - s
            core_cnt, med_me = int(fc[pix].sum()), float(np.median(fme[pix]))
            med_b, med_g, med_rb = float(np.median(fb[pix])), float(np.median(fg[pix])), abs(float(np.median(fr[pix])) - float(np.median(fb[pix])))
            if (area >= 9 and core_cnt >= 6 and core_cnt / area >= 0.25 and med_me > 95.0 and med_b > 160.0 and med_rb < 40.0) or (
                    area <= 80 and float(fme[pix].max()) > 80.0 and med_me > 65.0 and med_b > 142.0 and med_g < 95.0 and med_rb < 45.0):
                keep_lut[int(lab[s])] = True
        accepted_holes = keep_lut[hole_labels]
    hard_bg = exterior_bg | accepted_holes
    fringe, key = grow(hard_bg, 3) & ~hard_bg, np.array(key_rgb, dtype=np.float32)
    ramp = np.clip((dist - 72.0 * 0.72) / (72.0 * 0.56), 0.0, 1.0)
    axis = (key - key.mean()) / max(1e-6, float(np.linalg.norm(key - key.mean())))
    held, k_key, solid = rgb @ axis.astype(np.float32), float(key @ axis), ~hard_bg & ~fringe
    k_piece = np.where(solid, held, 0.0).astype(np.float32)
    known = bleed(k_piece, solid, 5); span = k_piece - k_key; sure = known & (np.abs(span) > 55.0)
    a_unmix = np.where(sure, np.clip((held - k_key) / np.where(sure, span, 1.0), 0.0, 1.0), ramp)
    alpha = np.where(hard_bg, 0.0, 1.0).astype(np.float32); alpha[fringe] = a_unmix[fringe]
    alpha[fringe & (mag_excess >= 115.0) & (r > 170.0) & (b > 170.0) & (g < 95.0)] = 0.0
    out_rgb, mix = rgb.copy(), fringe & (alpha > 0.0) & (alpha < 1.0)
    if np.any(mix):
        am = np.maximum(alpha[mix], 0.2)[:, None]
        out_rgb[mix] = np.clip((rgb[mix] - (1.0 - am) * key) / am, 0.0, 255.0)
    alpha_u8 = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8); alpha_u8[alpha_u8 < 20] = 0
    rr, gg, bb = out_rgb[:, :, 0], out_rgb[:, :, 1], out_rgb[:, :, 2]
    spill = ((grow(alpha_u8 < 220, 4) & (alpha_u8 > 0)) & ((np.minimum(rr, bb) - gg) > 10.0)) | (
        (alpha_u8 > 0) & ((np.minimum(rr, bb) - gg) > 24.0))
    if np.any(spill):
        cap = gg + 8.0; excess = np.maximum(0.0, np.minimum(rr, bb) - cap)
        rr = np.where(spill & (rr > cap), np.minimum(cap + 8.0, np.maximum(cap, rr - excess * 0.9)), rr)
        bb = np.where(spill, np.minimum(bb, cap), bb)
        out_rgb = np.stack([rr, gg, bb], axis=2)
    fg_labels = label_components(alpha_u8 > 24)
    keep_fg = np.bincount(fg_labels.ravel()) >= 40; keep_fg[0] = False
    alpha_u8[~keep_fg[fg_labels]] = 0
    return np.dstack([np.clip(np.round(out_rgb), 0, 255).astype(np.uint8), alpha_u8])


def tight_bbox(mask: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(mask)
    if len(ys) == 0: raise RuntimeError("Empty foreground mask.")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def _bbox_dist(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> int:
    return max(max(0, a[0] - b[2], b[0] - a[2]), max(0, a[1] - b[3], b[1] - a[3]))


def _comp_stats(lbl_map: np.ndarray, fg_raw: np.ndarray) -> list[dict]:
    n = int(lbl_map.max())
    if n == 0: return []
    areas = np.bincount(lbl_map[fg_raw], minlength=n + 1)
    comps = []
    for c in range(1, n + 1):
        if areas[c] == 0: continue
        ys, xs = np.nonzero((lbl_map == c) & fg_raw)
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        comps.append({"id": c, "area": int(areas[c]), "bbox": (x0, y0, x1, y1), "cx": 0.5 * (x0 + x1), "cy": 0.5 * (y0 + y1)})
    return comps


def split_sheet_props(rgba: np.ndarray, expected: int | tuple[int, ...], sheet_key: str) -> list[np.ndarray]:
    allowed = (expected,) if isinstance(expected, int) else tuple(sorted(expected))
    min_exp, max_exp = allowed[0], allowed[-1]
    h, w = rgba.shape[:2]
    fg_raw = rgba[:, :, 3] > 24
    min_area = max(800, int(0.0007 * w * h))
    lbl_map = label_components(grow(fg_raw, 6))
    comps = _comp_stats(lbl_map, fg_raw)
    cores = [c for c in comps if c["area"] >= min_area]

    if len(cores) < min_exp:
        lbl_map = label_components(fg_raw)
        comps = _comp_stats(lbl_map, fg_raw)
        cores = [c for c in comps if c["area"] >= min_area]
    if len(cores) < min_exp:
        strict = rgba[:, :, 3] > 185
        lbl_map = label_components(strict)
        comps = _comp_stats(lbl_map, strict)
        cores = [c for c in comps if c["area"] >= min_area]
        if len(cores) >= min_exp:
            anchors = sorted(cores, key=lambda c: c["area"], reverse=True)[:max_exp]
            assign = lbl_map.copy()
            ys, xs = np.nonzero(fg_raw & (assign == 0))
            for y, x in zip(ys, xs):
                assign[y, x] = min(anchors, key=lambda a: (x - a["cx"]) ** 2 + (y - a["cy"]) ** 2)["id"]
            lbl_map, comps, cores = assign, anchors, anchors
    if len(cores) < min_exp:
        raise RuntimeError(f"{sheet_key}: found {len(cores)} cores < expected {min_exp}: {[c['bbox'] for c in cores]}")

    desc = sorted(cores, key=lambda c: c["area"], reverse=True)
    merge_dist, micro_dist = int(0.06 * min(w, h)), max(24, int(0.025 * min(w, h)))
    target_n = min_exp
    for k in allowed[1:]:
        if len(desc) < k:
            break
        cand = desc[k - 1]
        med_top = float(np.median([c["area"] for c in desc[:k - 1]]))
        d_top = min(_bbox_dist(cand["bbox"], a["bbox"]) for a in desc[:k - 1])
        if cand["area"] >= 0.15 * med_top or (d_top > merge_dist and cand["area"] >= max(min_area * 2, int(0.003 * w * h))):
            target_n = k

    anchors = desc[:target_n]
    med_area = float(np.median([a["area"] for a in anchors]))
    anchor_groups = {a["id"]: [a["id"]] for a in anchors}
    for extra in comps:
        if extra["id"] in anchor_groups: continue
        nearest = min(anchors, key=lambda a: _bbox_dist(extra["bbox"], a["bbox"]))
        d = _bbox_dist(extra["bbox"], nearest["bbox"])
        if extra["area"] >= min_area:
            if extra["area"] < 0.15 * med_area and d <= merge_dist: anchor_groups[nearest["id"]].append(extra["id"])
            elif extra["area"] < 0.15 * med_area: print(f"  [warn] {sheet_key}: discarded stray area={extra['area']}", file=sys.stderr)
            else: raise RuntimeError(f"{sheet_key}: unexpected extra object area={extra['area']} bbox={extra['bbox']}")
        elif d <= micro_dist:
            anchor_groups[nearest["id"]].append(extra["id"])

    anchors_by_y = sorted(anchors, key=lambda a: a["cy"])
    med_h = float(np.median([a["bbox"][3] - a["bbox"][1] for a in anchors_by_y]))
    rows: list[list[dict]] = [[anchors_by_y[0]]]
    for a in anchors_by_y[1:]:
        if a["cy"] - rows[-1][0]["cy"] > 0.45 * med_h: rows.append([a])
        else: rows[-1].append(a)
    ordered = [a for row in rows for a in sorted(row, key=lambda c: c["cx"])]
    masks = []
    for a in ordered:
        m = np.isin(lbl_map, anchor_groups[a["id"]]) & (rgba[:, :, 3] > 0)
        m = m | (grow(m, 2) & (rgba[:, :, 3] > 0) & (rgba[:, :, 3] <= 24))
        masks.append(m)
    return masks


def crop_and_save_prop(rgba: np.ndarray, mask: np.ndarray, spec: dict, dst: Path, pad: int) -> None:
    arr = rgba.copy()
    arr[~mask, 3] = 0
    alpha = arr[:, :, 3]
    x0, y0, x1, y1_nz = tight_bbox(alpha > 0)
    _, _, _, y1_sol = tight_bbox(alpha >= 128)
    grounded = bool(spec.get("grounded", True))

    if grounded:
        y1 = y1_sol
        left_pad = right_pad = pad
        if spec.get("cross_center"):
            by0 = max(y0, y1 - max(1, int(round(0.20 * (y1 - y0)))))
            _, bxs = np.nonzero(alpha[by0:y1, x0:x1] >= 128)
            if len(bxs):
                cx_base, pw = float(np.median(bxs)), x1 - x0
                if 0.25 * pw <= cx_base <= 0.75 * pw:
                    need = int(round(2.0 * cx_base - pw))
                    if need > 0: right_pad = pad + need
                    elif need < 0: left_pad = pad + (-need)
        out_w, out_h, dx0, dy0 = (x1 - x0) + left_pad + right_pad, (y1 - y0) + pad, left_pad, pad
    elif spec.get("square_center"):
        cx_s, cy_s = 0.5 * (x0 + x1), 0.5 * (y0 + y1_nz)
        half = int(np.ceil(max(x1 - x0, y1_nz - y0) * 0.5)) + pad
        out_w = out_h = 2 * half
        y1, dx0, dy0 = y1_nz, int(round(half - (cx_s - x0))), int(round(half - (cy_s - y0)))
    else:
        y1, out_w, out_h, dx0, dy0 = y1_nz, (x1 - x0) + 2 * pad, (y1_nz - y0) + 2 * pad, pad, pad

    buf = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    buf[dy0:dy0 + (y1 - y0), dx0:dx0 + (x1 - x0)] = arr[y0:y1, x0:x1]
    col = buf[:, :, :3].astype(np.float32)
    reached = bleed(col, buf[:, :, 3] > 24, 4)
    col[~reached] = 0.0
    clear = buf[:, :, 3] == 0
    buf[:, :, :3][clear] = np.clip(np.round(col[clear]), 0, 255).astype(np.uint8)
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(buf, "RGBA").save(dst)


def _mask_holes(mask: np.ndarray) -> int:
    if not np.any(mask): return 0
    x0, y0, x1, y1 = tight_bbox(mask)
    sub = np.ones((y1 - y0 + 2, x1 - x0 + 2), dtype=bool)
    sub[1:-1, 1:-1] = ~mask[y0:y1, x0:x1]
    ext = label_components(sub)
    return int(np.count_nonzero((~mask[y0:y1, x0:x1]) & ~(ext[1:-1, 1:-1] == ext[0, 0])))


def verify_prop(png_path: Path, spec: dict, pad: int) -> tuple[dict, bool]:
    arr = np.asarray(Image.open(png_path).convert("RGBA"), dtype=np.uint8)
    h, w = arr.shape[:2]
    alpha, rgb = arr[:, :, 3], arr[:, :, :3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    nz_y, nz_x = np.nonzero(alpha > 0)
    sol_y, _ = np.nonzero(alpha >= 128)
    gap_top, gap_bot_nz = (int(nz_y.min()), int((h - 1) - nz_y.max())) if len(nz_y) else (h, h)
    gap_bot_sol = int((h - 1) - sol_y.max()) if len(sol_y) else h
    gap_left, gap_right = (int(nz_x.min()), int((w - 1) - nz_x.max())) if len(nz_x) else (w, w)
    res_mag = int(np.count_nonzero((alpha > 0) & (r > 170) & (b > 170) & (g < 95) & ((np.minimum(r, b) - g) > 105)))
    interior_hole_px = _mask_holes(alpha > 0)
    grounded = bool(spec.get("grounded", True))
    ok = (res_mag == 0) and ((gap_bot_sol == 0 and gap_bot_nz == 0) if grounded else (min(gap_top, gap_bot_nz, gap_left, gap_right) >= pad))
    if spec.get("square_center"): ok = ok and (w == h)
    if spec.get("require_holes"): ok = ok and (interior_hole_px > 0)
    return {"name": spec["name"], "width": w, "height": h, "grounded": grounded, "bottom_gap_nz": gap_bot_nz,
            "bottom_gap_solid": gap_bot_sol, "top_gap_nz": gap_top, "left_gap_nz": gap_left, "right_gap_nz": gap_right,
            "residual_magenta_px": res_mag, "interior_hole_px": interior_hole_px, "square": w == h, "ok": ok}, ok


def build_contact_sheet(records: list[tuple[Path, dict]], out_jpg: Path) -> None:
    cols, cell_w, img_h, footer_h = 4, 420, 360, 64
    rows = max(1, (len(records) + cols - 1) // cols)
    cell_h, w_all, h_all = img_h + footer_h, cols * cell_w, rows * (img_h + footer_h)
    yy, xx = np.indices((h_all, w_all))
    bg = np.where((((xx // 16) + (yy // 16)) % 2 == 0)[:, :, None], np.array([230, 223, 209], np.uint8), np.array([216, 207, 190], np.uint8))
    canvas = Image.fromarray(bg, "RGB").convert("RGBA")
    draw, font = ImageDraw.Draw(canvas), ImageFont.load_default(size=14)
    for idx, (p, m) in enumerate(records):
        r_idx, c_idx = divmod(idx, cols)
        x0, y0 = c_idx * cell_w, r_idx * cell_h
        im = Image.open(p).convert("RGBA")
        sc = min((cell_w - 28) / max(1, im.width), (img_h - 28) / max(1, im.height))
        nw, nh = max(1, int(round(im.width * sc))), max(1, int(round(im.height * sc)))
        base_y = y0 + img_h - 14
        py = (base_y - nh) if m["grounded"] else (y0 + (img_h - nh) // 2)
        canvas.alpha_composite(im.resize((nw, nh), Image.Resampling.LANCZOS), (x0 + (cell_w - nw) // 2, py))
        if m["grounded"]: draw.line([x0 + 8, base_y, x0 + cell_w - 8, base_y], fill=(200, 90, 50, 220), width=2)
        draw.rectangle([x0, y0 + img_h, x0 + cell_w - 1, y0 + cell_h - 1], fill=(42, 33, 25, 240))
        l2 = f"{m['width']}x{m['height']} | gap={m['bottom_gap_solid']} | mag={m['residual_magenta_px']} | holes={m['interior_hole_px']}"
        draw.text((x0 + 10, y0 + img_h + 8), f"{m['name']} [{'GROUND' if m['grounded'] else 'FLOAT'}]", fill=(252, 244, 226, 255), font=font)
        draw.text((x0 + 10, y0 + img_h + 32), l2, fill=(224, 206, 178, 255), font=font)
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(95, 76, 58, 130), width=1)
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_jpg, quality=93)


def find_raw(raw_dir: Path, stem: str) -> Path | None:
    for ext in (".png", ".jpg", ".jpeg", ".webp", ".PNG", ".JPG", ".JPEG", ".WEBP"):
        cand = raw_dir / f"{stem}{ext}"
        if cand.exists(): return cand
    return None


def _load_sheet(raw_dir: Path, key: str) -> np.ndarray:
    p = find_raw(raw_dir, key)
    if not p: raise FileNotFoundError(f"Missing {key}.* in {raw_dir}")
    return extract_rgba_sheet(ImageOps.exif_transpose(Image.open(p)).convert("RGB"))


def _save_prop_list(rgba: np.ndarray | None, pairs: list[tuple[dict, np.ndarray | None]],
                    solo: dict[str, Path | None], out_dir: Path, pad: int) -> None:
    for s, mask in pairs:
        src = solo.get(s["name"])
        if src is not None:
            sr = extract_rgba_sheet(ImageOps.exif_transpose(Image.open(src)).convert("RGB"))
            crop_and_save_prop(sr, split_sheet_props(sr, 1, s["name"])[0], s, out_dir / f"{s['name']}.png", pad)
        elif rgba is not None and mask is not None:
            crop_and_save_prop(rgba, mask, s, out_dir / f"{s['name']}.png", pad)


def process_season(season: str, raw_dir: Path, out_dir: Path, pad: int) -> None:
    specs = PROPS[season]
    by_name = {s["name"]: s for s in specs}
    solo = {s["name"]: find_raw(raw_dir, s["name"]) for s in specs}
    if all(solo[s["name"]] is not None for s in specs if not s.get("optional") and not (season == "winter" and s["name"] == "winter_curtain_right")):
        _save_prop_list(None, [(s, None) for s in specs if solo[s["name"]] is not None], solo, out_dir, pad)
        if season == "winter" and solo["winter_curtain_right"] is None:
            ImageOps.mirror(Image.open(out_dir / "winter_curtain_left.png").convert("RGBA")).save(out_dir / "winter_curtain_right.png")
        return

    if season == "spring":
        rgba = _load_sheet(raw_dir, "spring_props")
        _save_prop_list(rgba, list(zip(specs, split_sheet_props(rgba, 3, "spring_props"))), solo, out_dir, pad)
    elif season == "summer":
        sa, sb, sc = find_raw(raw_dir, "summer_props_a"), find_raw(raw_dir, "summer_props_b"), find_raw(raw_dir, "summer_props")
        if sc and not (sa and sb):
            rgba = _load_sheet(raw_dir, "summer_props")
            _save_prop_list(rgba, list(zip(specs, split_sheet_props(rgba, 6, "summer_props"))), solo, out_dir, pad)
        else:
            for key, sl in (("summer_props_a", specs[:3]), ("summer_props_b", specs[3:])):
                if all(solo[s["name"]] is not None for s in sl):
                    _save_prop_list(None, [(s, None) for s in sl], solo, out_dir, pad)
                else:
                    rgba = _load_sheet(raw_dir, key)
                    _save_prop_list(rgba, list(zip(sl, split_sheet_props(rgba, 3, key))), solo, out_dir, pad)
    elif season == "autumn":
        rgba = _load_sheet(raw_dir, "autumn_props")
        masks = split_sheet_props(rgba, (3, 4), "autumn_props")
        if len(masks) == 3:
            pairs = list(zip([s for s in specs if not s.get("optional")], masks))
            if solo["autumn_sunset_disc"] is not None: pairs.append((by_name["autumn_sunset_disc"], None))
        else:
            astro_m = max(masks[1:], key=_mask_holes)
            ginkgo_m, sunset_m = sorted([m for m in masks[1:] if m is not astro_m], key=np.count_nonzero)
            pairs = list(zip([by_name["autumn_rose_tree"], by_name["autumn_astrolabe"], by_name["autumn_ginkgo_leaf"],
                              by_name["autumn_sunset_disc"]], [masks[0], astro_m, ginkgo_m, sunset_m]))
        _save_prop_list(rgba, pairs, solo, out_dir, pad)
    elif season == "winter":
        rgba = _load_sheet(raw_dir, "winter_props")
        masks = split_sheet_props(rgba, (3, 4), "winter_props")
        _save_prop_list(rgba, list(zip(specs[:len(masks)], masks)), solo, out_dir, pad)
        if len(masks) == 3 and solo["winter_curtain_right"] is None:
            ImageOps.mirror(Image.open(out_dir / "winter_curtain_left.png").convert("RGBA")).save(out_dir / "winter_curtain_right.png")
        elif len(masks) == 3 and solo["winter_curtain_right"] is not None:
            _save_prop_list(None, [(by_name["winter_curtain_right"], None)], solo, out_dir, pad)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--season", choices=["spring", "summer", "autumn", "winter", "all"], default="all")
    ap.add_argument("--raw-dir", type=Path, default=ROOT / "frames/raw_props")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "assets/props")
    ap.add_argument("--pad", type=int, default=4)
    ap.add_argument("--verify-only", action="store_true")
    ap.add_argument("--json-out", type=Path, default=None)
    args = ap.parse_args()
    all_records, report, all_ok = [], {}, True
    for season in (list(PROPS) if args.season == "all" else [args.season]):
        if not args.verify_only: process_season(season, args.raw_dir, args.out_dir, args.pad)
        for s in PROPS[season]:
            p = args.out_dir / f"{s['name']}.png"
            if s.get("optional") and not p.exists():
                print(f"  [{season.upper():6s}] {s['name']:24s} SKIP (optional, not present)"); continue
            m, ok = verify_prop(p, s, args.pad)
            report[s["name"]] = m; all_records.append((p, m)); all_ok = all_ok and ok
            print(f"  [{season.upper():6s}] {s['name']:24s} {m['width']}x{m['height']} gap_sol={m['bottom_gap_solid']} "
                  f"mag={m['residual_magenta_px']} holes={m['interior_hole_px']} {'PASS' if ok else 'FAIL'}")
    sheet_jpg = args.out_dir / ("props_sheet.jpg" if args.season == "all" else f"props_{args.season}_sheet.jpg")
    build_contact_sheet(all_records, sheet_jpg)
    print(f"\nContact sheet -> {sheet_jpg} ({'ALL PASS' if all_ok else 'FAIL'})")
    if args.json_out:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(json.dumps({"all_ok": all_ok, "props": report}, indent=2), encoding="utf-8")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
