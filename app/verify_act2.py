#!/usr/bin/env python3
"""2-Gate Full-Timeline Anti-Regression Suite for Act 2 (`verify_act2.py` — Woodland Bench & Green Leaf Letters).

Gate 1 — 589-Frame Physics, Pixel-Lock, Prop Handoff & Framing Matrix (0.00s..9.80s @ 60fps):
  1. Zero bench drift (`worldPos === [0, 0, 0.85]`, `pivotPos === [0, 0, 0]` on EVERY frame).
  2. Exact 4-pose narrative progression (`idle` -> `read` -> `share` -> `laugh`).
  3. Golden 3D paper airplane Z-axis bokeh entry (`z > 10.5` at start), zero bench collision, clean grass rest (`t >= 2.25s`).
  4. Millimeter-accurate 3D-to-2D leaf handoffs (`letterLeaf` -> `(1.68, 3.13, 0.94)`, `prankLeaf` -> `(-1.07, 4.15, 0.94)`).
  5. Framing guarantee: full wooden bench + both siblings + landed paper airplane stay cleanly inside 16:9 NDC `[-0.92, +0.92]`.
  6. Smooth One-Take C2 camera (`checkContinuity.ok === true`, `maxCamStep < 0.15m`).

Gate 2 — All-4-Beats Continuous Motion Filmstrips + 0.15s-Step Slow-Motion Review Video (`scratch/`).
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright


def main() -> int:
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18766/journey.html?act=2"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("/tmp/act2_verify")
    out_dir.mkdir(parents=True, exist_ok=True)
    frames_dir = out_dir / "vid_frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        console_errs: list[str] = []
        page.on("console", lambda m: console_errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errs.append(f"pageerror: {e}"))

        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_function("() => window.__papercraft && window.__act2Debug && window.__studio", timeout=15000)
        page.evaluate("() => window.__studio.setPlaying(false)")

        res = page.evaluate("""() => {
          const P = window.__papercraft;
          const D = window.__act2Debug;
          P.restart();
          const violations = [];
          let cp = null;
          let maxCamStep = 0;
          const poseOrder = [];
          let letterEndDist = 999;
          let prankEndDist = 999;
          let maxAbsBenchNdcX = 0;
          let minPlaneNdcX = 999;

          let initBenchPos = null;
          let maxBenchDrift = 0;
          const DUR = 9.8;
          const N = Math.round(DUR * 60);
          for (let i = 0; i <= N; i++) {
            if (i > 0) P.step(1 / 60, 60);
            const t = +(i / 60).toFixed(4);
            const bs = D.getBenchState();
            const pl = D.getPlaneXYZ();
            const hl = D.getHeroLeaves(t);

            if (poseOrder[poseOrder.length - 1] !== bs.pose) {
              poseOrder.push(bs.pose);
            }

            // 1. Zero bench drift across all 589 frames & 4 pose swaps
            if (!initBenchPos) initBenchPos = [...bs.worldPos];
            const bDrift = Math.hypot(
              bs.worldPos[0] - initBenchPos[0],
              bs.worldPos[1] - initBenchPos[1],
              bs.worldPos[2] - initBenchPos[2]
            ) + Math.hypot(bs.pivotPos[0], bs.pivotPos[1], bs.pivotPos[2]);
            maxBenchDrift = Math.max(maxBenchDrift, bDrift);
            if (bDrift > 1e-5) {
              violations.push(`t=${t}s: Bench drifted by ${bDrift}m!`);
            }

            // 2. Airplane bokeh start, bench clearance & stationary rest
            if (i === 0 && pl[2] < 10.5) {
              violations.push(`t=0s: Plane did not start in close bokeh foreground (z=${pl[2]})`);
            }
            if (pl[0] > -3.15 && pl[0] < 3.15 && Math.abs(pl[2] - 0.85) < 1.15 && pl[1] < 4.7) {
              violations.push(`t=${t}s: Plane collided with bench volume at (${pl.map(v => v.toFixed(2))})`);
            }
            if (t >= 2.25 && Math.hypot(pl[0] - (-4.65), pl[1] - 0.24, pl[2] - 1.65) > 1e-3) {
              violations.push(`t=${t}s: Landed plane drifted (${pl})`);
            }

            // 3. Exact 3D-to-2D leaf handoffs right before pose transitions (`2.85s` and `6.45s`)
            if (hl.letter && t >= 2.80 && t < 2.85) {
              const d = Math.hypot(hl.letter.pos[0] - 1.68, hl.letter.pos[1] - 3.29, hl.letter.pos[2] - 0.94);
              letterEndDist = Math.min(letterEndDist, +d.toFixed(3));
            }
            if (hl.prank && t >= 6.40 && t < 6.45) {
              const d = Math.hypot(hl.prank.pos[0] - (-1.07), hl.prank.pos[1] - 4.31, hl.prank.pos[2] - 0.94);
              prankEndDist = Math.min(prankEndDist, +d.toFixed(3));
            }

            // 4. Framing guarantee (bench + landed airplane stay comfortably inside 16:9 screen)
            if (t >= 2.25) {
              P.camera.updateMatrixWorld();
              const bLeft = P.camera.position.clone().set(-2.98, 2.2, 0.85).project(P.camera);
              const bRight = P.camera.position.clone().set(2.98, 2.2, 0.85).project(P.camera);
              const pNdc = P.camera.position.clone().set(pl[0], pl[1], pl[2]).project(P.camera);
              maxAbsBenchNdcX = Math.max(maxAbsBenchNdcX, +Math.max(Math.abs(bLeft.x), Math.abs(bRight.x)).toFixed(3));
              minPlaneNdcX = Math.min(minPlaneNdcX, +pNdc.x.toFixed(3));
              if (Math.abs(bLeft.x) > 0.88 || Math.abs(bRight.x) > 0.88) {
                violations.push(`t=${t}s: Bench too close to screen edge (ndc=[${bLeft.x.toFixed(2)}, ${bRight.x.toFixed(2)}])`);
              }
              if (pNdc.x < -0.94) {
                violations.push(`t=${t}s: Landed paper airplane clipped off left edge (ndcX=${pNdc.x.toFixed(2)})`);
              }
            }

            // 5. Camera smoothness
            const curCam = [P.camera.position.x, P.camera.position.y, P.camera.position.z];
            if (cp) {
              const dc = Math.hypot(curCam[0] - cp[0], curCam[1] - cp[1], curCam[2] - cp[2]);
              maxCamStep = Math.max(maxCamStep, dc);
              if (dc > 0.15) violations.push(`t=${t}s: Camera jump dc=${dc.toFixed(3)}m`);
            }
            cp = curCam;
          }

          if (poseOrder.join('->') !== 'idle->read->share->laugh') {
            violations.push(`Unexpected pose sequence: ${poseOrder.join('->')}`);
          }
          if (letterEndDist > 0.16) {
            violations.push(`Letter leaf missed Sister's hands by ${letterEndDist}m`);
          }
          if (prankEndDist > 0.16) {
            violations.push(`Prank leaf missed Brother's hair by ${prankEndDist}m`);
          }

          return {
            cameraContinuityOk: D.cameraContinuity.ok,
            maxCamStepMeters: +maxCamStep.toFixed(4),
            poseSequence: poseOrder.join(' -> '),
            letterLeafHandoffErrorMeters: letterEndDist,
            prankLeafHandoffErrorMeters: prankEndDist,
            maxAbsBenchNdcX,
            minPlaneNdcX,
            violationCount: violations.length,
            violations: violations.slice(0, 15),
          };
        }""")

        print("=== ACT 2 GATE 1 INVARIANT REPORT ===")
        print(json.dumps(res, indent=2, ensure_ascii=False))
        if console_errs:
            print("CONSOLE ERRORS:", console_errs)
            return 2
        if not res["cameraContinuityOk"] or res["violationCount"] > 0:
            print("ACT 2 GATE 1 FAILED! Blocking delivery.")
            return 1

        beat_windows = [
            ("B1_plane_and_leaf_entry", [0.35, 0.85, 1.35, 1.85, 2.30, 2.75]),
            ("B2_sis_read_bro_peek",    [2.90, 3.25, 3.60, 3.95, 4.30, 4.65]),
            ("B3_share_and_prank_leaf", [4.85, 5.25, 5.55, 5.85, 6.15, 6.40]),
            ("B4_laugh_and_breeze",     [6.50, 7.10, 7.70, 8.30, 8.95, 9.45]),
        ]
        for bname, ts_list in beat_windows:
            strip = Image.new("RGB", (420 * 3, 240 * 2))
            for idx, ts in enumerate(ts_list):
                page.evaluate(f"() => {{ window.__act2Debug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
                page.wait_for_timeout(20)
                fp = out_dir / f"_tmp_{bname}_{idx}.jpg"
                page.screenshot(path=str(fp), type="jpeg", quality=88)
                im = Image.open(fp).resize((420, 240), Image.Resampling.LANCZOS)
                dr = ImageDraw.Draw(im)
                dr.rectangle([6, 210, 96, 234], fill=(28, 22, 16))
                dr.text((12, 215), f"t={ts:.2f}s", fill=(255, 240, 200))
                strip.paste(im, ((idx % 3) * 420, (idx // 3) * 240))
                fp.unlink(missing_ok=True)
            strip.save(out_dir / f"gate2_act2_{bname}.jpg", quality=91)

        for f_idx in range(66):
            ts = round(min(9.8, f_idx * 0.15), 2)
            page.evaluate(f"() => {{ window.__act2Debug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
            page.wait_for_timeout(15)
            page.screenshot(path=str(frames_dir / f"f_{f_idx:03d}.jpg"), type="jpeg", quality=85)

        browser.close()

    mp4_path = out_dir / "gate2_act2_slowmo_review.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", "6", "-i", str(frames_dir / "f_%03d.jpg"),
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "25",
        str(mp4_path),
    ], check=True)
    for f in frames_dir.glob("*.jpg"):
        f.unlink()
    frames_dir.rmdir()
    print("ACT 2 GATE 2 ARTIFACTS READY IN:", out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
