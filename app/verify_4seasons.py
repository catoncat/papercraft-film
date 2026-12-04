#!/usr/bin/env python3
"""E2E Verification Suite for Option A (Continuous 4-Season Horizontal Scroll Panorama, 38.00s, zero MP4s)."""
from __future__ import annotations

import json
import sys
import time
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "seasons"))
import extract_season_poses as pose_mod  # noqa: E402
import extract_season_props as prop_mod  # noqa: E402

FOUR_SEASON_FILES = [
    "journey.html", "poem_modes.js", "journey_4seasons.js",
    "seasons/film_config.js", "seasons/cast.local.example.json", "seasons/seasons_core.js", "seasons/paper_plane_trail.js", "seasons/panorama_bridges.js",
    "seasons/seasons_hud.js", "seasons/act1_spring.js", "seasons/act2_summer.js",
    "seasons/act3_autumn.js", "seasons/act4_winter.js", "seasons/seasons_music.js",
    "seasons/extract_season_poses.py", "seasons/extract_season_props.py",
    "seasons/enabled_acts.json", "verify_4seasons.py",
]
ALLOWED_LEGACY_MP4S = {"ch1_raw.mp4", "ch2_raw.mp4", "v4_check.mp4", "v5_check.mp4", "v6_act1_raw.mp4"}
FILMSTRIPS = {
    "filmstrip_spring.jpg": [0.35, 1.10, 1.55, 2.35, 3.25, 4.15, 5.10, 5.95, 6.65],
    "filmstrip_summer.jpg": [8.10, 9.10, 10.15, 10.85, 11.75, 12.85, 13.95, 14.95, 15.95],
    "filmstrip_autumn.jpg": [17.55, 18.45, 19.10, 19.85, 20.95, 22.15, 23.35, 24.35, 25.15],
    "filmstrip_winter.jpg": [26.65, 28.00, 29.40, 30.80, 31.45, 32.60, 34.35, 35.80, 37.10],
    "filmstrip_transitions.jpg": [6.85, 7.25, 7.65, 16.35, 16.75, 17.15, 25.45, 25.85, 26.25],
}


def check_hygiene(out_dir: Path) -> dict:
    line_counts = {}
    for rel in FOUR_SEASON_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing 4-season file: {rel}"
        n = len(p.read_text(encoding="utf-8").splitlines())
        assert n <= 450, f"Line budget exceeded: {rel} has {n} > 450 lines"
        line_counts[rel] = n

    enabled = json.loads((ROOT / "seasons/enabled_acts.json").read_text(encoding="utf-8"))
    for k in ("spring", "summer", "autumn", "winter", "music"):
        assert enabled.get(k) is True, f"enabled_acts.json[{k}] != True: {enabled}"

    mp4_hits = []
    for p in ROOT.rglob("*.mp4"):
        rel = p.relative_to(ROOT).as_posix()
        if p.parent == ROOT / "frames" and p.name in ALLOWED_LEGACY_MP4S:
            mtime = datetime.fromtimestamp(p.stat().st_mtime)
            if mtime < datetime(2026, 11, 30):
                continue
        mp4_hits.append(rel)
    assert not mp4_hits, f"Forbidden MP4 deliverable(s) found: {mp4_hits}"
    assert not list(out_dir.glob("*.mp4")), f"MP4 found in {out_dir}"

    pose_summary = {}
    for season, cfg in pose_mod.SEASONS.items():
        paths = [ROOT / "assets/poses" / f"{n}.png" for n in cfg["names"]]
        metrics, ok = pose_mod.verify_group(paths, cfg["anchor_mode"], cfg["anchor_bottom_frac"])
        assert ok, f"Pose hygiene FAIL for {season}: {metrics}"
        sizes = {(m["width"], m["height"]) for m in metrics}
        assert len(sizes) == 1, f"{season} pose size mismatch: {sizes}"
        for m in metrics:
            assert m["residual_magenta_px"] == 0 and m["dx_shift"] == 0 and m["dy_shift"] == 0
            assert m["bottom_gap_nz"] == 0 and m["bottom_gap_solid"] == 0
        pose_summary[season] = {"count": len(metrics), "size": list(sizes)[0], "max_mag_px": 0, "shift_px": [0, 0]}

    prop_count = 0
    for season, specs in prop_mod.PROPS.items():
        for spec in specs:
            p = ROOT / "assets/props" / f"{spec['name']}.png"
            if spec.get("optional") and not p.exists():
                continue
            m, ok = prop_mod.verify_prop(p, spec, 4)
            assert ok and m["residual_magenta_px"] == 0, f"Prop hygiene FAIL: {m}"
            if spec.get("grounded", True):
                assert m["bottom_gap_nz"] == 0 and m["bottom_gap_solid"] == 0, f"Grounded gap FAIL: {m}"
            prop_count += 1

    return {"line_counts": line_counts, "poses": pose_summary, "props_verified": prop_count, "mp4_violations": 0}


def attach_listeners(page) -> list[str]:
    errs: list[str] = []
    page.add_init_script(
        "(() => { window.__glLost = false; "
        "window.addEventListener('webglcontextlost', () => { window.__glLost = true; }, true); })();"
    )
    page.on("console", lambda m: errs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: errs.append(f"requestfailed: {r.url} ({r.failure})"))
    page.on("response", lambda r: errs.append(f"http {r.status}: {r.url}") if r.status >= 400 else None)
    return errs


def measure_fps(page, warmup_ms: int = 1200, sample_ms: int = 1400) -> dict:
    page.evaluate("() => window.__studio.setPlaying(true)")
    page.wait_for_timeout(warmup_ms)
    res = page.evaluate(f"""() => new Promise((resolve) => {{
      const ts = [];
      const step = (now) => {{
        ts.push(now);
        if (ts.length >= 2 && now - ts[0] >= {sample_ms}) {{
          const dts = ts.slice(1).map((t, i) => t - ts[i]);
          const gl = window.__papercraft.post.renderer.getContext();
          resolve({{
            fps: +(dts.length * 1000 / (ts[ts.length - 1] - ts[0])).toFixed(2),
            frames: dts.length,
            maxDtMs: +Math.max(...dts).toFixed(2),
            glErr: gl.getError(),
            glLost: !!window.__glLost,
          }});
          return;
        }}
        requestAnimationFrame(step);
      }};
      requestAnimationFrame(step);
    }})""")
    assert res["fps"] >= 55.0, f"FPS below 55: {res}"
    assert res["glErr"] == 0 and not res["glLost"], f"WebGL error: {res}"
    return res


def wait_ready(page, errs: list[str], expr: str, timeout_s: float = 25.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if errs:
            raise AssertionError(f"Runtime errors while waiting for ready: {errs}")
        if page.evaluate(f"() => Boolean({expr})"):
            return
        page.wait_for_timeout(120)
    raise TimeoutError(f"Timed out waiting for {expr}; errs={errs}")


def check_legacy_routes(p, base_url: str) -> dict:
    out = {}
    for act_key, dbg_var in [("1", "__act1Debug"), ("2", "__act2Debug")]:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        errs = attach_listeners(page)
        page.goto(f"{base_url}?act={act_key}", wait_until="domcontentloaded")
        loader_present = page.evaluate("() => !!document.getElementById('seasons-loading')")
        assert not loader_present, f"?act={act_key} should not show #seasons-loading"
        wait_ready(page, errs, f"window.__papercraft?.ready && window.{dbg_var} && window.__studio", 25.0)
        page.evaluate("() => { window.__studio.setPlaying(false); window.__studio.seekTo(2.0); }")
        st = page.evaluate(f"""() => ({{
          contOk: window.{dbg_var}.cameraContinuity?.ok ?? false,
          glErr: window.__papercraft.post.renderer.getContext().getError(),
          glLost: !!window.__glLost,
          time: +(window.__papercraft.time ?? 0).toFixed(2),
        }})""")
        browser.close()
        assert not errs, f"Legacy ?act={act_key} errors: {errs}"
        assert st["contOk"] and st["glErr"] == 0 and not st["glLost"], f"Legacy ?act={act_key} bad state: {st}"
        out[f"act={act_key}"] = st
    return out


def run_gate1(p, base_url: str) -> tuple[dict, object, object, list[str]]:
    browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    errs = attach_listeners(page)
    t_start = time.time()
    page.goto(base_url, wait_until="domcontentloaded")
    loader_info = page.evaluate("""() => {
      const el = document.getElementById('seasons-loading');
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { display: cs.display, text: el.textContent.trim() };
    }""")
    assert loader_info and loader_info["display"] != "none" and "四季星愿" in loader_info["text"], f"Missing loading veil: {loader_info}"
    wait_ready(page, errs, "window.__papercraft?.ready && window.__fourSeasonsDebug && window.__studio", 25.0)
    cold_load_s = round(time.time() - t_start, 2)
    assert page.evaluate("() => document.getElementById('seasons-loading') === null"), "#seasons-loading still in DOM after HUD mount"
    assert page.evaluate("() => document.getElementById('cotton-page-turn') === null"), "Legacy 2D cotton-page-turn wipe still in DOM!"

    fps_report = {"all": measure_fps(page)}
    for mode in ("spring", "summer", "autumn", "winter"):
        page.click(f'[data-season="{mode}"]')
        assert page.evaluate("() => window.__fourSeasonsDebug.activeMode") == mode
        fps_report[mode] = measure_fps(page, warmup_ms=1100, sample_ms=1300)
    page.click('[data-season="all"]')
    assert page.evaluate("() => window.__fourSeasonsDebug.activeMode") == "all"

    page.evaluate("() => window.__studio.setPlaying(false)")
    box = page.locator("#hud-scrubber").bounding_box()
    assert box and box["width"] > 100
    y_mid = box["y"] + box["height"] / 2
    page.mouse.move(box["x"] + box["width"] * 0.12, y_mid)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] * 0.56, y_mid, steps=6)
    page.mouse.up()
    scrub_state = page.evaluate("() => ({ t: window.__fourSeasonsDebug.globalTime, act: window.__fourSeasonsDebug.activeAct })")
    assert 16.5 <= scrub_state["t"] <= 25.0, f"Scrubber drag failed: {scrub_state}"

    poem_labels = []
    for _ in range(2):
        page.click("#btn-poem")
        poem_labels.append(page.locator("#btn-poem").inner_text().strip())
    assert poem_labels == ["诗句: 关", "诗句: 开"], f"Unexpected poem cycle: {poem_labels}"

    cam_before = page.evaluate("() => window.__fourSeasonsDebug.camPos")
    page.click("#btn-cam")
    assert "自由视角开" in page.locator("#btn-cam").inner_text()
    cbox = page.locator("canvas").bounding_box()
    page.mouse.move(cbox["x"] + cbox["width"] * 0.5, cbox["y"] + cbox["height"] * 0.5)
    page.mouse.down()
    page.mouse.move(cbox["x"] + cbox["width"] * 0.68, cbox["y"] + cbox["height"] * 0.42, steps=5)
    page.mouse.up()
    cam_after = page.evaluate("() => window.__fourSeasonsDebug.camPos")
    assert sum((a - b) ** 2 for a, b in zip(cam_before, cam_after)) > 1.0, f"Free cam drag no-op: {cam_before} -> {cam_after}"
    page.click("#btn-cam")
    assert "电影机位" in page.locator("#btn-cam").inner_text()

    page.click("#btn-music")
    page.wait_for_function("() => document.querySelector('#btn-music')?.classList.contains('active')", timeout=12000)
    music_on_lbl = page.locator("#btn-music").inner_text().strip()
    page.click("#btn-music")
    music_off_lbl = page.locator("#btn-music").inner_text().strip()
    assert music_on_lbl == "🔊 配乐开" and music_off_lbl == "♪ 配乐", f"Music toggle mismatch: {music_on_lbl} -> {music_off_lbl}"

    # Full 38.00s One-Take Panorama Sweep (1/30s steps, ZERO cuts!)
    sweep = page.evaluate("""() => {
      const P = window.__papercraft, D = window.__fourSeasonsDebug;
      window.__studio.setPlaying(false);
      P.restart();
      const N = Math.round(38.00 * 30);
      const acts = [], sumPoses = [], autPoses = [], winPoses = [], sprBroPoses = new Set(), sprSisPoses = new Set();
      const benchPosSet = new Set(), violations = [];
      let prevCam = null, maxDwellStep = 0, maxPanStep = 0, slowWalkMax = 0, jitterMax = 0;
      let starEarly = null, starLate = null, bridgeCrownY = 0, whaleMaxY = -99, minPlaneY = 999;

      for (let i = 0; i <= N; i++) {
        if (i > 0) P.step(1 / 30, 30);
        const t = +(i / 30).toFixed(4);
        const act = D.activeAct, tel = D.actorsTelemetry, inPan = D.inPanoramaGlide;
        if (acts[acts.length - 1] !== act) acts.push(act);
        slowWalkMax = Math.max(slowWalkMax, tel.slowWalkSec ?? 0);
        jitterMax = Math.max(jitterMax, tel.baseJitterPx ?? 0);
        if (t >= 1.20 && t <= 33.80 && tel.plane) {
          minPlaneY = Math.min(minPlaneY, tel.plane[1]);
        }
        if (act === 'spring') {
          if (tel.sister?.pose) sprSisPoses.add(tel.sister.pose);
          if (tel.brother?.pose) sprBroPoses.add(tel.brother.pose);
          if (tel.bridgeCrownY) bridgeCrownY = Math.max(bridgeCrownY, tel.bridgeCrownY);
        } else if (act === 'summer') {
          if (tel.benchPos) benchPosSet.add(tel.benchPos.join(','));
          if (tel.whaleY != null) whaleMaxY = Math.max(whaleMaxY, tel.whaleY);
          if (sumPoses[sumPoses.length - 1] !== tel.pose) sumPoses.push(tel.pose);
        } else if (act === 'autumn') {
          if (autPoses[autPoses.length - 1] !== tel.pose) autPoses.push(tel.pose);
        } else if (act === 'winter') {
          if (winPoses[winPoses.length - 1] !== tel.pose) winPoses.push(tel.pose);
          const localT = t - 26.30;
          if (localT >= 1.0 && localT <= 4.95) starEarly = starEarly || tel.starIgnited;
          if (localT >= 5.25) starLate = (starLate === null ? true : starLate) && !!tel.starIgnited;
        }
        const cam = D.camPos;
        if (prevCam) {
          const dc = Math.hypot(cam[0] - prevCam[0], cam[1] - prevCam[1], cam[2] - prevCam[2]);
          if (inPan) {
            maxPanStep = Math.max(maxPanStep, dc);
            if (dc > 3.2) violations.push(`t=${t}: pan cam jump ${dc.toFixed(3)}m`);
          } else {
            maxDwellStep = Math.max(maxDwellStep, dc);
            if (dc > 0.85) violations.push(`t=${t}: dwell cam jump ${dc.toFixed(3)}m`);
          }
        }
        prevCam = cam;
      }
      return {
        contOk: D.cameraContinuity.ok, contIssues: D.cameraContinuity.issues || [],
        acts, sprSisPoseCount: sprSisPoses.size, sprBroPoseCount: sprBroPoses.size,
        bridgeCrownY, whaleMaxY: +whaleMaxY.toFixed(2), minPlaneY: +minPlaneY.toFixed(2),
        slowWalkMax, jitterMax, benchPos: [...benchPosSet],
        sumPoses, autPoses, winPoses, starEarly, starLate,
        maxDwellStep: +maxDwellStep.toFixed(4), maxPanStep: +maxPanStep.toFixed(4), violations,
        endCamX: +(prevCam ? prevCam[0] : 0).toFixed(2),
        glErr: P.post.renderer.getContext().getError(), glLost: !!window.__glLost,
      };
    }""")

    assert sweep["contOk"] and not sweep["violations"], f"Timeline sweep failed: {sweep}"
    assert sweep["acts"] == ["spring", "summer", "autumn", "winter"], f"Unexpected act order: {sweep['acts']}"
    assert sweep["sprSisPoseCount"] >= 4 and sweep["sprBroPoseCount"] >= 4, f"Spring poses missing: {sweep}"
    assert sweep["bridgeCrownY"] >= 1.85, f"Spring high-arch bridge crown too low: {sweep}"
    assert sweep["whaleMaxY"] >= 1.70, f"Summer breaching whale missing/too low: {sweep}"
    assert sweep["minPlaneY"] >= 4.40, f"Paper airplane flew too close to ground: {sweep}"
    assert sweep["endCamX"] >= 150.0, f"Panorama camera did not scroll to Winter (`x=156`): {sweep}"
    assert sweep["slowWalkMax"] == 0 and sweep["jitterMax"] == 0, f"Walk/jitter nonzero: {sweep}"
    assert sweep["benchPos"] == ["0.45,0,0.85"], f"Summer benchPos drifted: {sweep['benchPos']}"
    assert sweep["sumPoses"] == ["idle", "listen", "share", "laugh"], f"Summer poses: {sweep['sumPoses']}"
    assert sweep["autPoses"] == ["watch", "catch", "share", "keep"], f"Autumn poses: {sweep['autPoses']}"
    assert sweep["winPoses"] == ["arrive", "light_tree", "wonder", "finale"], f"Winter poses: {sweep['winPoses']}"
    assert sweep["starEarly"] is False and sweep["starLate"] is True, f"Star ignition check failed: {sweep}"
    assert sweep["glErr"] == 0 and not sweep["glLost"], f"WebGL error after sweep: {sweep}"

    # Pure borderless sky subtitle check + Literary Winter Poem check + Finale memorial dedication check
    page.evaluate("() => window.__studio.seekTo(30.50)")
    win_sub = page.evaluate("() => window.__fourSeasonsDebug.subtitleStyle")
    assert win_sub and win_sub["display"] != "none" and win_sub["backgroundImage"] == "none" and win_sub["borderStyle"] == "none", f"Winter subtitle not borderless: {win_sub}"
    assert "漫天星辰都在今夜温柔靠拢" in win_sub["text"], f"Winter subtitle text mismatch: {win_sub}"

    local_cfg_path = ROOT / "seasons/cast.local.json"
    local_cfg = json.loads(local_cfg_path.read_text(encoding="utf-8")) if local_cfg_path.is_file() else {}
    exp_sis = str(local_cfg.get("sister") or "小星")
    exp_bro = str(local_cfg.get("brother") or "小愿")
    page.evaluate("() => window.__studio.seekTo(36.00)")
    ded_sub = page.evaluate("() => window.__fourSeasonsDebug.dedicationStyle")
    assert ded_sub and ded_sub["display"] != "none" and ded_sub["opacity"] > 0.85 and exp_sis in ded_sub["text"] and exp_bro in ded_sub["text"], f"Finale dedication failed: {ded_sub} (expected {exp_sis}, {exp_bro})"

    report = {
        "cold_load_s": cold_load_s,
        "loading_veil": loader_info,
        "fps": fps_report,
        "hud_controls": {
            "scrubber_drag": scrub_state,
            "poem_cycle": poem_labels,
            "cam_drag_delta": [round(b - a, 3) for a, b in zip(cam_before, cam_after)],
            "music_toggle": [music_on_lbl, music_off_lbl],
        },
        "timeline_sweep": sweep,
        "winter_subtitle": win_sub,
        "finale_dedication": ded_sub,
    }
    return report, browser, page, errs


def render_gate2(page, out_dir: Path) -> list[str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    generated = []
    page.evaluate("() => { const h = document.getElementById('director-studio-hud'); if (h) h.style.display = 'none'; }")
    for fname, timestamps in FILMSTRIPS.items():
        strip = Image.new("RGB", (480 * 3, 270 * 3))
        for idx, ts in enumerate(timestamps):
            page.evaluate(f"() => {{ window.__studio.setPlaying(false); window.__fourSeasonsDebug.setFreeCamOverride(null); window.__studio.seekTo({ts}); }}")
            page.wait_for_timeout(35)
            tmp = out_dir / f"_tmp_{idx}.jpg"
            page.screenshot(path=str(tmp), type="jpeg", quality=92)
            im = Image.open(tmp).resize((480, 270), Image.Resampling.LANCZOS)
            dr = ImageDraw.Draw(im)
            dr.rectangle([6, 240, 108, 264], fill=(24, 18, 13))
            dr.text((12, 245), f"t={ts:.2f}s", fill=(255, 240, 200))
            strip.paste(im, ((idx % 3) * 480, (idx // 3) * 270))
            tmp.unlink(missing_ok=True)
        out_path = out_dir / fname
        strip.save(out_path, quality=92)
        generated.append(str(out_path))
    page.evaluate("() => { const h = document.getElementById('director-studio-hud'); if (h) h.style.display = ''; }")
    return generated


def main() -> int:
    base_url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18766/journey.html"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "frames/verify_4seasons"
    out_dir.mkdir(parents=True, exist_ok=True)

    hygiene = check_hygiene(out_dir)
    with sync_playwright() as p:
        gate1, browser, page, errs = run_gate1(p, base_url)
        filmstrips = render_gate2(page, out_dir)
        browser.close()
        assert not errs, f"Runtime errors during Gate 1 / Gate 2: {errs}"

        legacy = check_legacy_routes(p, base_url)

        b_cap = p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu"])
        pg_cap = b_cap.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        cap_errs = attach_listeners(pg_cap)
        pg_cap.goto(f"{base_url}?capture=1", wait_until="domcontentloaded")
        assert pg_cap.evaluate("() => document.getElementById('seasons-loading') === null"), "?capture=1 left #seasons-loading in DOM"
        wait_ready(pg_cap, cap_errs, "window.__papercraft?.ready && window.__fourSeasonsDebug", 25.0)
        b_cap.close()
        assert not cap_errs, f"?capture=1 errors: {cap_errs}"

    assert not list(out_dir.glob("*.mp4")), "MP4 generated in output dir!"
    print(json.dumps({"hygiene": hygiene, "legacy": legacy, "gate1": gate1, "gate2_filmstrips": filmstrips, "errors": errs}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
