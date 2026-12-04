#!/usr/bin/env python3
"""2-Gate Verification Suite for BOTH Act 1 -> Act 2 Continuous Transition Modes (`12_book` & `12_onetake`)."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright


def verify_mode(p, base_url: str, mode_key: str, out_dir: Path) -> bool:
    url = f"{base_url}?act={mode_key}"
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    errs: list[str] = []
    page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))

    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("() => window.__papercraft && window.__comboDebug && window.__studio", timeout=15000)
    page.evaluate("() => window.__studio.setPlaying(false)")

    res = page.evaluate("""() => {
      const P = window.__papercraft;
      const D = window.__comboDebug;
      P.restart();
      const violations = [];
      const poses = [];
      let cp = null, maxCamStep = 0;
      const N = Math.round(D.totalDuration * 60);

      for (let i = 0; i <= N; i++) {
        if (i > 0) P.step(1 / 60, 60);
        const t = +(i / 60).toFixed(4);
        const st = D.getState(t);

        if (t >= 9.75 && st.runnersVisible) {
          violations.push(`t=${t}s: Act 1 runners still visible during/after transition!`);
        }
        if (t >= D.act2Start && poses[poses.length - 1] !== st.benchPose) {
          poses.push(st.benchPose);
        }

        const curCam = [P.camera.position.x, P.camera.position.y, P.camera.position.z];
        if (cp) {
          const dc = Math.hypot(curCam[0] - cp[0], curCam[1] - cp[1], curCam[2] - cp[2]);
          const isCoveredBookCut = D.mode === '12_book' && Math.abs(t - 11.44) < 0.03 && st.pageTurnVisible;
          if (!isCoveredBookCut) {
            maxCamStep = Math.max(maxCamStep, dc);
            const limit = D.mode === '12_onetake' ? 0.85 : 0.35;
            if (dc > limit) violations.push(`t=${t}s: Uncovered camera jump dc=${dc.toFixed(2)}m`);
          }
        }
        cp = curCam;
      }

      if (poses.join('->') !== 'idle->read->share->laugh') {
        violations.push(`Unexpected Act 2 pose progression: ${poses.join('->')}`);
      }
      return {
        mode: D.mode,
        totalDuration: D.totalDuration,
        cameraContinuityOk: D.cameraContinuity.ok,
        cameraContinuityIssues: D.cameraContinuity.issues || [],
        maxUncoveredCamStepMeters: +maxCamStep.toFixed(4),
        act2Poses: poses.join(' -> '),
        violationCount: violations.length,
        violations: violations.slice(0, 12),
      };
    }""")

    print(f"=== [{mode_key}] GATE 1 REPORT ===")
    print(json.dumps(res, indent=2, ensure_ascii=False))
    if errs:
        print("CONSOLE ERRORS:", errs)
        browser.close()
        return False
    if res["violationCount"] > 0:
        browser.close()
        return False

    # Gate 2: 9-panel (3x3) filmstrip across the 1->2 transition seam & Act 2 payoff
    ts_list = (
        [9.90, 10.45, 10.85, 11.18, 11.44, 11.72, 12.15, 13.80, 18.60]
        if mode_key == "12_book"
        else [9.90, 10.45, 10.80, 11.02, 11.25, 11.60, 12.15, 13.60, 18.40]
    )
    strip = Image.new("RGB", (420 * 3, 240 * 3))
    for idx, ts in enumerate(ts_list):
        page.evaluate(f"() => {{ window.__comboDebug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
        page.wait_for_timeout(20)
        fp = out_dir / f"_tmp_{mode_key}_{idx}.jpg"
        page.screenshot(path=str(fp), type="jpeg", quality=88)
        im = Image.open(fp).resize((420, 240), Image.Resampling.LANCZOS)
        dr = ImageDraw.Draw(im)
        dr.rectangle([6, 210, 106, 234], fill=(28, 22, 16))
        dr.text((12, 215), f"t={ts:.2f}s", fill=(255, 240, 200))
        strip.paste(im, ((idx % 3) * 420, (idx // 3) * 240))
        fp.unlink(missing_ok=True)
    strip.save(out_dir / f"gate2_{mode_key}_transition_9up.jpg", quality=91)
    browser.close()
    return True


def main() -> int:
    base_url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18766/journey.html"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("/tmp/verify_12_combo")
    out_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        ok1 = verify_mode(p, base_url, "12_book", out_dir)
        ok2 = verify_mode(p, base_url, "12_onetake", out_dir)
    if not (ok1 and ok2):
        return 1
    print("BOTH 1->2 MODES VERIFIED CLEANLY IN:", out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
