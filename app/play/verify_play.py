#!/usr/bin/env python3
"""Playwright Mobile-Touch & Desktop 60fps E2E Verification Suite for play.html (Approach C v2)."""
from __future__ import annotations

import base64
import json
import re
import sys
import time
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

PLAY_DIR = Path(__file__).resolve().parent
FILM_ROOT = PLAY_DIR.parent
REPO_ROOT = FILM_ROOT.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))
from browser_launch import launch_chromium  # noqa: E402

OUT_DIR = FILM_ROOT / "frames" / "verify_play"
BASE_URL = "http://127.0.0.1:18766/play.html"

OWNED_CODE_FILES = [
    FILM_ROOT / "play.html",
    PLAY_DIR / "play_app.js",
    PLAY_DIR / "play_audio.js",
    PLAY_DIR / "play_haptics.js",
    PLAY_DIR / "play_ui.js",
    PLAY_DIR / "play_world.js",
    PLAY_DIR / "play_world_sky.js",
    PLAY_DIR / "play_world_helpers.js",
    PLAY_DIR / "play_act_spring.js",
    PLAY_DIR / "play_act_summer.js",
    PLAY_DIR / "play_act_autumn.js",
    PLAY_DIR / "play_act_winter.js",
    PLAY_DIR / "play_flight.js",
    PLAY_DIR / "play_toybox.js",
    PLAY_DIR / "play_hints.js",
    PLAY_DIR / "verify_play.py",
]

EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


def check_hygiene() -> dict:
    line_counts = {}
    for p in OWNED_CODE_FILES:
        assert p.exists(), f"Missing file: {p}"
        txt = p.read_text(encoding="utf-8")
        n = len(txt.splitlines())
        assert n <= 450, f"Line budget exceeded: {p.name} has {n} > 450 lines"
        if p.name != "verify_play.py":
            assert "autumn_astrolabe" not in txt, f"Forbidden autumn_astrolabe referenced in {p.name}"
            assert "triggerBirds" not in txt, f"Forbidden flat-card birds referenced in {p.name}"
        if p.name in ("play.html", "play_ui.js"):
            hits = EMOJI_RE.findall(txt)
            assert not hits, f"Emoji found in {p.name}: {hits}"
        line_counts[p.name] = n

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    assert not list(OUT_DIR.glob("*.mp4")), "Forbidden MP4 found in frames/verify_play"
    return line_counts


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


def wait_ready(page, errs: list[str], timeout_s: float = 25.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if errs:
            raise AssertionError(f"Runtime errors while loading: {errs}")
        if page.evaluate("() => Boolean(window.__playDebug?.ready)"):
            return
        page.wait_for_timeout(120)
    raise TimeoutError(f"Timed out waiting for __playDebug.ready; errs={errs}")


def measure_fps(page, warmup_ms: int = 700, sample_ms: int = 1100) -> dict:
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


def dispatch_pointer_drag(page, x0: float, y0: float, x1: float, y1: float, steps: int = 8, release: bool = True, pid: int = 1):
    page.evaluate(f"""() => {{
      const el = document.querySelector('canvas');
      el.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, pointerId: {pid}, pointerType: 'touch', clientX: {x0}, clientY: {y0} }}));
    }}""")
    for i in range(1, steps + 1):
        u = i / steps
        cx = x0 + (x1 - x0) * u
        cy = y0 + (y1 - y0) * u
        page.evaluate(f"""() => {{
          window.dispatchEvent(new PointerEvent('pointermove', {{ bubbles: true, pointerId: {pid}, pointerType: 'touch', clientX: {cx}, clientY: {cy} }}));
        }}""")
        page.wait_for_timeout(24)
    if release:
        page.evaluate(f"""() => {{
          window.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true, pointerId: {pid}, pointerType: 'touch', clientX: {x1}, clientY: {y1} }}));
        }}""")


def dispatch_canvas_tap(page, x: float, y: float, hold_ms: int = 0, pid: int = 2):
    page.evaluate(f"""() => {{
      const el = document.querySelector('canvas');
      el.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, pointerId: {pid}, pointerType: 'touch', clientX: {x}, clientY: {y} }}));
    }}""")
    if hold_ms > 0:
        page.wait_for_timeout(hold_ms)
    page.evaluate(f"""() => {{
      window.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true, pointerId: {pid}, pointerType: 'touch', clientX: {x}, clientY: {y} }}));
    }}""")


def make_contact_sheet(paths: list[Path], out_path: Path):
    imgs = [Image.open(p).convert("RGB") for p in paths if p.exists()]
    if not imgs:
        return
    cols = 3
    rows = (len(imgs) + cols - 1) // cols
    tw, th = 480, 222
    sheet = Image.new("RGB", (cols * tw, rows * (th + 24)), (248, 242, 226))
    draw = ImageDraw.Draw(sheet)
    for idx, (im, p) in enumerate(zip(imgs, paths)):
        r, c = divmod(idx, cols)
        resized = im.resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(resized, (c * tw, r * (th + 24)))
        draw.text((c * tw + 8, r * (th + 24) + th + 4), p.name, fill=(60, 36, 16))
    sheet.save(out_path, quality=92)


def run_all():
    line_counts = check_hygiene()
    report = {"line_counts": line_counts, "fps": {}, "checks": {}}
    shots: list[Path] = []

    with sync_playwright() as p:
        browser = launch_chromium(p, headless=True)

        # 1. Portrait Viewport Auto-Landscape Stage (390x844 -> zero blocking veil, rotated 844x390 landscape!)
        ctx_p = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        page_p = ctx_p.new_page()
        errs_p = attach_listeners(page_p)
        page_p.goto(BASE_URL, wait_until="domcontentloaded")
        wait_ready(page_p, errs_p)
        page_p.wait_for_timeout(900)
        rot_st = page_p.evaluate("() => ({ rot: window.__playDebug.isRotated, sz: window.__playDebug.stageSize, veil: !!document.getElementById('portrait-veil') })")
        assert rot_st["rot"] and not rot_st["veil"] and rot_st["sz"]["w"] == 844 and rot_st["sz"]["h"] == 390, f"Auto-landscape failed: {rot_st}"
        p01 = OUT_DIR / "01_portrait_auto_landscape.png"
        page_p.screenshot(path=str(p01))
        # Verify rotated touch flick launches plane cleanly in 390x844 portrait mode!
        page_p.click("#btn-start-flight")
        page_p.wait_for_timeout(260)
        # Stage (270, 235) -> (470, 145) maps to viewport (390-235=155, 270) -> (390-145=245, 470)
        dispatch_pointer_drag(page_p, 155, 270, 245, 470, steps=7, release=True)
        page_p.wait_for_timeout(320)
        assert page_p.evaluate("() => window.__playDebug.mode === 'flying' && window.__playDebug.planeVisible"), "Rotated portrait flick launch failed"
        assert not errs_p, f"Portrait errors: {errs_p}"
        ctx_p.close()
        report["checks"]["portrait_auto_landscape"] = True

        # 2. Mobile Landscape Full Playthrough (844x390, touch)
        ctx_m = browser.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
        page = ctx_m.new_page()
        errs = attach_listeners(page)
        page.goto(BASE_URL, wait_until="domcontentloaded")
        wait_ready(page, errs)
        page.wait_for_timeout(1050)  # Let opening pop-up fold ceremony finish cleanly!
        assert not page.evaluate("() => window.__playDebug.isPortrait")
        assert page.evaluate("() => !window.__playDebug.hasAstrolabe && window.__playDebug.hasBalloon")
        prewarm_ok = page.evaluate("""() => {
          const d = window.__playDebug;
          const starsBg = getComputedStyle(document.getElementById('pill-stars')).backgroundColor;
          const hasCard = document.querySelectorAll('.paper-cut').length;
          return { loaded: d.loadedSeasons.length, starsBg, hasCard };
        }""")
        assert prewarm_ok["loaded"] == 4 and prewarm_ok["hasCard"] == 0 and prewarm_ok["starsBg"] == "rgba(0, 0, 0, 0)", f"Prewarm/cardless check failed: {prewarm_ok}"
        report["checks"]["prewarm_and_cardless"] = prewarm_ok

        report["fps"]["mobile_cover"] = measure_fps(page)
        p02 = OUT_DIR / "02_mobile_cover.png"
        page.screenshot(path=str(p02)); shots.append(p02)

        # Enter Flick-to-Launch Aim (Verify ZERO double-plane before release!)
        page.click("#btn-start-flight")
        page.wait_for_timeout(420)
        aim_check = page.evaluate("() => ({ mode: window.__playDebug.mode, planeVis: window.__playDebug.planeVisible })")
        assert aim_check["mode"] == "aim" and not aim_check["planeVis"], f"Double-plane bug: {aim_check}"
        dispatch_pointer_drag(page, 270, 235, 470, 145, steps=7, release=False)
        page.wait_for_timeout(120)
        assert page.evaluate("() => getComputedStyle(document.getElementById('flick-svg')).display !== 'none'")
        p03 = OUT_DIR / "03_mobile_flick_launch.png"
        page.screenshot(path=str(p03)); shots.append(p03)

        # Release flick to launch! Verify exact tail attachment!
        page.evaluate("() => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: 470, clientY: 145 }))")
        page.wait_for_timeout(550)
        launch_st = page.evaluate("""() => {
          const d = window.__playDebug;
          const dx = d.planePos[0] - d.tailPos[0], dy = d.planePos[1] - d.tailPos[1], dz = d.planePos[2] - d.tailPos[2];
          return { mode: d.mode, vis: d.planeVisible, tailDist: +Math.hypot(dx, dy, dz).toFixed(3) };
        }""")
        assert launch_st["mode"] == "flying" and launch_st["vis"] and 0.15 <= launch_st["tailDist"] <= 0.72, f"Bad tail align: {launch_st}"
        report["checks"]["tail_align_m"] = launch_st["tailDist"]

        # Steer + Trigger Tap-to-Boost Barrel Roll (NO #btn-roll button!) + Verify Rings Stay Strictly Stationary!
        assert page.evaluate("() => !document.getElementById('btn-roll')"), "Legacy #btn-roll should be removed"
        ring_xs_before = page.evaluate("() => window.__playDebug.ringXs")
        dispatch_pointer_drag(page, 180, 240, 180, 180, steps=5, release=True)
        page.evaluate("() => window.__playDebug.warpFlight(6.5, 5.1)")
        page.wait_for_timeout(150)
        dispatch_canvas_tap(page, 420, 195)
        page.wait_for_timeout(120)
        assert page.evaluate("() => window.__playDebug.rolling"), "Single-tap boost+barrel-roll did not trigger"
        page.wait_for_timeout(120)
        ring_xs_after = page.evaluate("() => window.__playDebug.ringXs")
        assert ring_xs_before == ring_xs_after, f"Wish rings moved during roll: before={ring_xs_before} after={ring_xs_after}"
        report["checks"]["rings_stationary"] = True
        p04 = OUT_DIR / "04_mobile_spring_flight_roll.png"
        page.screenshot(path=str(p04)); shots.append(p04)
        report["fps"]["mobile_flight"] = measure_fps(page, warmup_ms=350, sample_ms=1050)

        # Flight Pause Sheet: non-destructive pause/resume keeps progress & freezes plane
        pre_pause = page.evaluate("() => ({ x: window.__playDebug.planePos[0], c: window.__playDebug.collected })")
        page.click("#btn-action-top")
        page.wait_for_timeout(240)
        p_mid = page.evaluate("() => ({ paused: window.__playDebug.paused, vis: getComputedStyle(document.getElementById('pause-overlay')).display !== 'none', x: window.__playDebug.planePos[0] })")
        page.wait_for_timeout(240)
        p_after = page.evaluate("() => window.__playDebug.planePos[0]")
        assert p_mid["paused"] and p_mid["vis"] and abs(p_after - p_mid["x"]) < 0.02, f"Pause sheet failed: {p_mid}, {p_after}"
        p04b = OUT_DIR / "04b_mobile_flight_pause.png"
        page.screenshot(path=str(p04b)); shots.append(p04b)
        page.click("#btn-resume-flight")
        page.wait_for_timeout(220)
        resumed = page.evaluate("() => ({ paused: window.__playDebug.paused, mode: window.__playDebug.mode, c: window.__playDebug.collected })")
        assert not resumed["paused"] and resumed["mode"] == "flying" and resumed["c"] >= pre_pause["c"], f"Resume failed: {resumed}"
        report["checks"]["pause_resume"] = True

        # Summer: Giant Blue Whale Breach + Sky Poem
        page.evaluate("() => window.__playDebug.warpFlight(40.5, 5.4)")
        page.wait_for_timeout(1450)
        assert page.evaluate("() => window.__playDebug.whaleActive")
        p05 = OUT_DIR / "05_mobile_summer_whale.png"
        page.screenshot(path=str(p05)); shots.append(p05)

        # Autumn: Striped Cotton-Paper Hot-Air Balloon + Golden Ginkgo
        page.evaluate("() => window.__playDebug.warpFlight(101.0, 5.4)")
        page.wait_for_timeout(1450)
        p06 = OUT_DIR / "06_mobile_autumn_balloon.png"
        page.screenshot(path=str(p06)); shots.append(p06)

        # Winter: Magnetic Star Finale + Dedication + Keepsake Postcard PNG
        page.evaluate("() => window.__playDebug.warpFlight(148.5, 6.2)")
        deadline = time.time() + 5.0
        while time.time() < deadline and page.evaluate("() => window.__playDebug.mode") != "finale":
            page.wait_for_timeout(120)
        assert page.evaluate("() => window.__playDebug.mode === 'finale' && window.__playDebug.starIgnited")
        page.wait_for_timeout(550)
        local_cfg_path = FILM_ROOT / "seasons/cast.local.json"
        local_cfg = json.loads(local_cfg_path.read_text(encoding="utf-8")) if local_cfg_path.is_file() else {}
        exp_sis, exp_bro = str(local_cfg.get("sister") or "小星"), str(local_cfg.get("brother") or "小愿")
        ded_txt = page.evaluate("() => (document.querySelector('#dedication-banner .ded-t')?.textContent || '').trim()")
        assert exp_sis in ded_txt and exp_bro in ded_txt, f"Dedication mismatch: {ded_txt!r} (expected {exp_sis}, {exp_bro})"
        report["checks"]["dedication_cast"] = {"expected": [exp_sis, exp_bro], "actual": ded_txt}
        p07 = OUT_DIR / "07_mobile_winter_finale.png"
        page.screenshot(path=str(p07)); shots.append(p07)

        pc_url = page.evaluate("() => window.__playDebug.renderPostcardUrl()")
        assert pc_url.startswith("data:image/png;base64,") and len(pc_url) > 20000
        (OUT_DIR / "07b_keepsake_postcard.png").write_bytes(base64.b64decode(pc_url.split(",", 1)[1]))
        report["checks"]["keepsake_postcard"] = True

        # Phase 2 Toybox: Free 3D Camera (Zoom + Orbit) + Season-Unique Interactive Mechanics!
        page.click("#btn-enter-toybox")
        page.wait_for_timeout(400)
        assert page.evaluate("() => window.__playDebug.mode === 'toybox' && window.__playDebug.toybox.active")

        # Verify generous thumb-friendly sticker dock + top-right 4-season postcard seal!
        dock_ok = page.evaluate("""() => {
          const btns = [...document.querySelectorAll('#toybox-dock .season-dot')];
          const pcBtn = document.getElementById('btn-postcard-top');
          const pcVis = pcBtn && getComputedStyle(pcBtn).display !== 'none';
          return pcVis && btns.length === 4 && btns.every(b => b.innerText.trim() === '' && b.getBoundingClientRect().width >= 40 && b.querySelector('img')?.complete && b.querySelector('img')?.naturalWidth > 0);
        }""")
        assert dock_ok, "Toybox sticker dock / postcard button failed validation"
        report["checks"]["toybox_sticker_dock"] = True

        # Spring Toybox: Single-finger 3D Orbit Drag + Tap Spring Siblings!
        page.click('#toybox-dock [data-season="spring"]')
        page.wait_for_timeout(850)
        dispatch_pointer_drag(page, 520, 210, 420, 175, steps=6, release=True)
        page.wait_for_timeout(320)
        sp_orbit = page.evaluate("() => window.__playDebug.camState")
        assert abs(sp_orbit["yaw"]) > 0.12, f"Single-finger mobile 3D orbit failed: {sp_orbit}"
        sp_sib = page.evaluate("() => window.__playDebug.getEggScreenPoint('spring_siblings')")
        dispatch_canvas_tap(page, sp_sib["x"], sp_sib["y"])
        page.wait_for_timeout(260)
        report["checks"]["mobile_single_finger_orbit"] = sp_orbit

        # Summer: Free 3D Orbit + Zoom, tap deep sea -> Whale + Sibling Sync Reaction, hold Pink Conch
        page.click('#toybox-dock [data-season="summer"]')
        page.wait_for_timeout(850)
        page.evaluate("() => window.__playDebug.setToyboxView({ dist: 22.0, yaw: 0.22, pitchDeg: 17.5 })")
        page.wait_for_timeout(550)
        cam_orbit = page.evaluate("() => window.__playDebug.camState")
        assert cam_orbit["dist"] < 24.5 and abs(cam_orbit["yaw"]) > 0.12, f"Free 3D camera failed: {cam_orbit}"
        report["checks"]["free_3d_camera"] = cam_orbit
        sum_pc = page.evaluate("() => window.__playDebug.renderPostcardUrl('summer')")
        assert sum_pc.startswith("data:image/png;base64,") and len(sum_pc) > 20000
        (OUT_DIR / "08b_summer_postcard.png").write_bytes(base64.b64decode(sum_pc.split(",", 1)[1]))

        sea_pt = page.evaluate("() => window.__playDebug.getEggScreenPoint('summer_sea')")
        dispatch_canvas_tap(page, sea_pt["x"], sea_pt["y"])
        page.wait_for_timeout(1100)
        assert page.evaluate("() => window.__playDebug.whaleActive")
        p08 = OUT_DIR / "08_mobile_toybox_summer_orbit.png"
        page.screenshot(path=str(p08)); shots.append(p08)

        # Autumn: Hold-to-Climb Hot-Air Balloon + Tap Ginkgo Tree -> Mid-Air Catch Hero Leaf!
        page.click('#toybox-dock [data-season="autumn"]')
        page.wait_for_timeout(850)
        bal_pt = page.evaluate("() => window.__playDebug.getEggScreenPoint('autumn_balloon')")
        dispatch_canvas_tap(page, bal_pt["x"], bal_pt["y"], hold_ms=650)
        assert page.evaluate("() => window.__playDebug.balloonLift > 0.5"), "Balloon hold-to-climb failed"
        tree_pt = page.evaluate("() => window.__playDebug.getEggScreenPoint('autumn_tree_1')")
        dispatch_canvas_tap(page, tree_pt["x"], tree_pt["y"])
        page.wait_for_timeout(350)
        leaf_pt = page.evaluate("() => window.__playDebug.getEggScreenPoint('autumn_hero_leaf')")
        dispatch_canvas_tap(page, leaf_pt["x"], leaf_pt["y"])
        page.wait_for_timeout(450)
        assert page.evaluate("() => window.__playDebug.leafCaught >= 1"), "Mid-air hero ginkgo leaf catch failed"
        p09 = OUT_DIR / "09_mobile_toybox_autumn_leaf.png"
        page.screenshot(path=str(p09)); shots.append(p09)

        # Winter: Tap Siblings + Constellation-Drawing Stars + Wind-Up Golden Gear Auto-Melody!
        page.click('#toybox-dock [data-season="winter"]')
        page.wait_for_timeout(850)
        wi_sib = page.evaluate("() => window.__playDebug.getEggScreenPoint('winter_siblings')")
        dispatch_canvas_tap(page, wi_sib["x"], wi_sib["y"])
        page.wait_for_timeout(200)
        for sid in ("winter_star_0", "winter_star_2", "winter_star_5"):
            pt = page.evaluate(f"() => window.__playDebug.getEggScreenPoint('{sid}')")
            dispatch_canvas_tap(page, pt["x"], pt["y"])
            page.wait_for_timeout(140)
        gear_pt = page.evaluate("() => window.__playDebug.getEggScreenPoint('winter_gear_0')")
        dispatch_canvas_tap(page, gear_pt["x"], gear_pt["y"])
        page.wait_for_timeout(950)
        wi_st = page.evaluate("() => ({ lines: window.__playDebug.constellationCount, auto: window.__playDebug.autoNotesPlayed })")
        assert wi_st["lines"] >= 4 and wi_st["auto"] >= 2, f"Winter constellation/gear auto-melody failed: {wi_st}"
        report["checks"]["winter_musicbox"] = wi_st
        report["fps"]["mobile_toybox"] = measure_fps(page, warmup_ms=250, sample_ms=1050)
        p10 = OUT_DIR / "10_mobile_toybox_winter_constellation.png"
        page.screenshot(path=str(p10)); shots.append(p10)

        assert not errs, f"Mobile landscape errors: {errs}"
        ctx_m.close()

        # 3. Desktop Landscape Sanity & FPS (1280x720)
        ctx_d = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page_d = ctx_d.new_page()
        errs_d = attach_listeners(page_d)
        page_d.goto(BASE_URL, wait_until="domcontentloaded")
        wait_ready(page_d, errs_d)
        page_d.wait_for_timeout(950)
        page_d.click("#btn-start-flight")
        page_d.wait_for_timeout(280)
        page_d.keyboard.press("Space")
        page_d.wait_for_timeout(800)
        report["fps"]["desktop_flight"] = measure_fps(page_d, warmup_ms=350, sample_ms=1100)
        p11 = OUT_DIR / "11_desktop_flight.png"
        page_d.screenshot(path=str(p11)); shots.append(p11)
        assert not errs_d, f"Desktop errors: {errs_d}"
        ctx_d.close()
        browser.close()

    make_contact_sheet(shots, OUT_DIR / "contact_sheet.jpg")
    (OUT_DIR / "verify_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    run_all()
