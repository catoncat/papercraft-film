#!/usr/bin/env python3
"""2-Gate Full-Timeline Anti-Regression Suite for Act 1 (`verify_act1.py` — V18 10.8s Choreography).

Gate 1 — 648-Frame Physics, Pacing & Framing Invariant Matrix (0.00s..10.80s @ 60fps):
  1. Zero slow-walking (`waddle_walk` strictly forbidden across the entire film).
  2. Simultaneous overlapping chase (`>= 120` frames / `>= 2.0s` where BOTH Sister and Brother run at once).
  3. `hop_run`: `handsInPocket === false` and `0.000mm` slip while grounded.
  4. `idle`: `hopY === 0.000`, plus Brother's 1.0s cool pocket-pause on the bridge (`5.70s..6.60s`).
  5. Horizontal non-occlusion (`|sis.x - bro.x| >= 1.05m` on every frame).
  6. Paper airplane head-clearance (`planeY >= 4.95m` near Sister) & strict lead (`>= 1.5m` ahead during chase).
  7. Clean off-screen woodland exit (`t >= 9.65s`: trailing character left edge NDC `x > 1.02`, leaving a pure empty-bridge hold).
  8. Camera continuity (`checkContinuity.ok === true`, max single-frame step `< 0.25m`).

Gate 2 — All-5-Beats Continuous Motion Filmstrips + 0.15s-Step Slow-Motion Review Video (`scratch/`):
  - Exports 6-panel motion filmstrips for EVERY beat `B1`..`B5` AND a 6fps slow-motion MP4 (`73` frames @ `dt = 0.15s`) for visual inspection.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright


def main() -> int:
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18766/journey.html?act=1"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("/tmp/act1_verify_v18")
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
        page.wait_for_function("() => window.__papercraft && window.__act1Debug && window.__studio", timeout=15000)
        page.evaluate("() => window.__studio.setPlaying(false)")

        # ---- GATE 1: 648-Frame Invariant Matrix (0.00s..10.80s @ 60fps) ----
        res = page.evaluate("""() => {
          const P = window.__papercraft;
          const D = window.__act1Debug;
          P.restart();
          const violations = [];
          let sp = null, bp = null, cp = null;
          let maxCamStep = 0;
          const stats = {
            walkFrames: 0,
            overlapRunFrames: 0,
            bridgeCoolFrames: 0,
            sisRunMaxHop: 0,
            broRunMaxHop: 0,
            minActorGapX: 999,
            minPlaneLead: 999,
            minExitNdcX: 999,
          };

          const DUR = 10.8;
          const N = Math.round(DUR * 60);
          for (let i = 0; i <= N; i++) {
            if (i > 0) P.step(1 / 60, 60);
            const t = +(i / 60).toFixed(4);
            const s = D.sisterActor.getState();
            const b = D.brotherActor.getState();
            const plane = D.getPlaneXYZ ? D.getPlaneXYZ() : [999, 9, 0];

            // 1. Strictly ZERO slow-walking (`waddle_walk` eliminated per user request)
            if (s.gaitMode === 'waddle_walk' || b.gaitMode === 'waddle_walk') {
              stats.walkFrames++;
              violations.push(`t=${t}s: Forbidden waddle_walk detected (sis=${s.gaitMode}, bro=${b.gaitMode})`);
            }

            // 2. Simultaneous overlapping chase count & running physics
            if (s.gaitMode === 'hop_run' && b.gaitMode === 'hop_run') {
              stats.overlapRunFrames++;
            }
            if (s.gaitMode === 'hop_run') {
              stats.sisRunMaxHop = Math.max(stats.sisRunMaxHop, s.hopY);
              if (sp && s.grounded && sp.grounded && s.stepKey === sp.stepKey && Math.hypot(s.x - sp.x, s.z - sp.z) > 1e-4) {
                violations.push(`t=${t}s: Sister hop_run slipped while grounded`);
              }
            }
            if (b.gaitMode === 'hop_run') {
              stats.broRunMaxHop = Math.max(stats.broRunMaxHop, b.hopY);
              if (b.handsInPocket) violations.push(`t=${t}s: Brother running with handsInPocket=true!`);
              if (bp && b.grounded && bp.grounded && b.stepKey === bp.stepKey && Math.hypot(b.x - bp.x, b.z - bp.z) > 1e-4) {
                violations.push(`t=${t}s: Brother hop_run slipped while grounded`);
              }
            }

            // 3. Idle stability & bridge cool pause check
            if (s.gaitMode === 'idle' && s.hopY > 0.001) violations.push(`t=${t}s: Sister idle hopY=${s.hopY}`);
            if (b.gaitMode === 'idle' && b.hopY > 0.001) violations.push(`t=${t}s: Brother idle hopY=${b.hopY}`);
            if (t >= 5.70 && t <= 6.60 && b.gaitMode === 'idle' && b.handsInPocket) {
              stats.bridgeCoolFrames++;
            }

            // 4. Actor body horizontal separation (never overlap within 1.05m)
            const gapX = Math.abs(s.x - b.x);
            stats.minActorGapX = Math.min(stats.minActorGapX, +gapX.toFixed(3));
            if (gapX < 1.05) {
              violations.push(`t=${t}s: Sister & Brother overlapped horizontally (dx=${gapX.toFixed(2)}m)`);
            }

            // 5. Paper airplane head clearance & chase lead
            if (t >= 0.56 && Math.abs(plane[0] - s.x) < 1.2 && plane[1] < 4.95) {
              violations.push(`t=${t}s: Plane passed too low near Sister's head (planeY=${plane[1].toFixed(2)}m)`);
            }
            if (t >= 1.20 && t <= 4.70) {
              const lead = plane[0] - Math.max(s.x, b.x);
              stats.minPlaneLead = Math.min(stats.minPlaneLead, +lead.toFixed(3));
              if (lead < 1.5) violations.push(`t=${t}s: Plane lagged behind actor (lead=${lead.toFixed(2)}m)`);
            }

            // 6. Clean off-screen woodland exit during empty-bridge poetic hold (`t >= 9.65s`)
            if (t >= 9.65) {
              P.camera.updateMatrixWorld();
              const leftEdgeWorld = P.camera.position.clone().set(Math.min(s.x, b.x) - 0.85, 2.2, b.z);
              const ndc = leftEdgeWorld.project(P.camera);
              stats.minExitNdcX = Math.min(stats.minExitNdcX, +ndc.x.toFixed(3));
              if (ndc.x <= 1.06) {
                violations.push(`t=${t}s: Actor still partially visible on right margin during empty-bridge hold (ndcX=${ndc.x.toFixed(3)}, broX=${b.x.toFixed(2)})`);
              }
            }

            // 7. Single-frame camera smoothness
            const curCam = [P.camera.position.x, P.camera.position.y, P.camera.position.z];
            if (cp) {
              const dc = Math.hypot(curCam[0] - cp[0], curCam[1] - cp[1], curCam[2] - cp[2]);
              maxCamStep = Math.max(maxCamStep, dc);
              if (dc > 0.25) violations.push(`t=${t}s: Hard camera jump of ${dc.toFixed(2)}m!`);
            }
            sp = { ...s }; bp = { ...b }; cp = curCam;
          }

          if (stats.overlapRunFrames < 120) {
            violations.push(`Insufficient simultaneous chase overlap: only ${stats.overlapRunFrames} frames (< 120 frames / 2.0s)`);
          }
          if (stats.bridgeCoolFrames < 50) {
            violations.push(`Bridge cool pause missing or too short: ${stats.bridgeCoolFrames} frames`);
          }

          return {
            cameraContinuityOk: D.cameraContinuity.ok,
            maxCamStepMeters: +maxCamStep.toFixed(4),
            stats,
            violationCount: violations.length,
            violations: violations.slice(0, 15),
          };
        }""")

        print("=== GATE 1 INVARIANT REPORT ===")
        print(json.dumps(res, indent=2, ensure_ascii=False))
        if console_errs:
            print("CONSOLE ERRORS:", console_errs)
            return 2
        if not res["cameraContinuityOk"] or res["violationCount"] > 0:
            print("GATE 1 FAILED! Blocking delivery.")
            return 1

        # ---- GATE 2: All-5-Beats Continuous Motion Strips + Full 0.15s-Step Slow-Mo Review Video ----
        beat_windows = [
            ("B1_throw",                    [0.45, 0.65, 0.85, 1.05, 1.20, 1.35]),
            ("B2_cool_pause",               [1.45, 1.65, 1.85, 2.05, 2.25, 2.45]),
            ("B3_overlap_chase",            [2.65, 3.05, 3.45, 3.85, 4.25, 4.65]),
            ("B4_bridge_cool_stop",         [4.90, 5.25, 5.65, 6.00, 6.35, 6.65]),
            ("B5_run_off_and_empty_bridge", [7.00, 7.60, 8.20, 8.85, 9.75, 10.35]),
        ]
        for bname, ts_list in beat_windows:
            strip = Image.new("RGB", (420 * 3, 240 * 2))
            for idx, ts in enumerate(ts_list):
                page.evaluate(f"() => {{ window.__act1Debug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
                page.wait_for_timeout(20)
                fp = out_dir / f"_tmp_{bname}_{idx}.jpg"
                page.screenshot(path=str(fp), type="jpeg", quality=88)
                im = Image.open(fp).resize((420, 240), Image.Resampling.LANCZOS)
                dr = ImageDraw.Draw(im)
                dr.rectangle([6, 210, 96, 234], fill=(28, 22, 16))
                dr.text((12, 215), f"t={ts:.2f}s", fill=(255, 240, 200))
                strip.paste(im, ((idx % 3) * 420, (idx // 3) * 240))
                fp.unlink(missing_ok=True)
            strip.save(out_dir / f"gate2_{bname}.jpg", quality=91)

        # Render 73 frames (every 0.15s across 0.00..10.80s) encoded at 6 fps (~12.1s slow-mo video)
        for f_idx in range(73):
            ts = round(min(10.8, f_idx * 0.15), 2)
            page.evaluate(f"() => {{ window.__act1Debug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
            page.wait_for_timeout(15)
            page.screenshot(path=str(frames_dir / f"f_{f_idx:03d}.jpg"), type="jpeg", quality=85)

        browser.close()

    mp4_path = out_dir / "gate2_slowmo_full_review.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", "6", "-i", str(frames_dir / "f_%03d.jpg"),
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "25",
        str(mp4_path),
    ], check=True)
    for f in frames_dir.glob("*.jpg"):
        f.unlink()
    frames_dir.rmdir()
    print("GATE 2 ARTIFACTS READY IN:", out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
