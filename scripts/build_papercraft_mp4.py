#!/usr/bin/env python3
"""Programmatic Deterministic 1080p 60fps Dual-Edition MP4 Synthesizer for `折纸里的童年长路 · 四季星愿`.

Single-pass WebCodecs capture -> Automatically outputs BOTH deliverables into `exports/`:
  1. Share Edition (`折纸里的童年长路_四季星愿_1080p_分享版.mp4`): `-crf 21 -maxrate 10M -bufsize 20M -g 120` (~38-45 MB)
  2. Master Edition (`折纸里的童年长路_四季星愿_1080p_60fps.mp4`): `-crf 16 -g 30` (archival master)
"""
from __future__ import annotations

import argparse
import base64
import functools
import http.server
import json
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import urlencode
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

SCRIPTS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS_DIR))
from browser_launch import launch_chromium  # noqa: E402

REPO_ROOT = SCRIPTS_DIR.parent
FILM_DIR = REPO_ROOT / "app"
DEFAULT_MASTER_OUT = REPO_ROOT / "exports" / "折纸里的童年长路_四季星愿_1080p_60fps.mp4"
DEFAULT_SHARE_OUT = REPO_ROOT / "exports" / "折纸里的童年长路_四季星愿_1080p_分享版.mp4"
PUBLIC_MASTER_OUT = REPO_ROOT / "exports" / "折纸里的童年长路_四季星愿_公开版_1080p_60fps.mp4"
PUBLIC_SHARE_OUT = REPO_ROOT / "exports" / "折纸里的童年长路_四季星愿_公开版_1080p_分享版.mp4"

PRESETS = {
    "share": {"crf": 21, "maxrate": "10M", "bufsize": "20M", "gop": 120, "audio_br": "192k"},
    "master": {"crf": 16, "maxrate": None, "bufsize": None, "gop": 30, "audio_br": "256k"},
}

CAL_PATCHES = [
    (20, 20, 20), (128, 128, 128), (235, 235, 235), (200, 40, 40),
    (40, 180, 60), (50, 60, 200), (230, 200, 60), (60, 200, 200),
]


def start_chunk_server(root_dir: Path, upload_state: dict, *, ignore_local_cast: bool = False) -> tuple[int, str, http.server.ThreadingHTTPServer]:
    lock = threading.Lock()
    token = secrets.token_hex(12)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def do_GET(self):
            clean_path = self.path.split("?", 1)[0]
            if clean_path == "/seasons/cast.local.json" and (ignore_local_cast or not Path(self.translate_path(clean_path)).is_file()):
                body = b"{}\n"
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            super().do_GET()

        def log_message(self, *args):
            pass

        def do_POST(self):
            m = re.fullmatch(rf"/__mp4_chunk/{token}/(\d+)", self.path)
            if not m:
                self.send_response(404); self.end_headers(); return
            n = int(self.headers.get("Content-Length", "0"))
            data = self.rfile.read(n) if n > 0 else b""
            with lock:
                fp, seq = upload_state.get("fp"), int(m[1])
                if fp is None or seq > upload_state.get("seq", 0):
                    self.send_response(409); self.end_headers(); return
                if seq == upload_state.get("seq", 0):
                    fp.write(data)
                    upload_state["seq"] = seq + 1
            self.send_response(204)
            self.end_headers()

    class FastServer(http.server.ThreadingHTTPServer):
        request_queue_size = 128

    srv = FastServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(root_dir)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1], f"/__mp4_chunk/{token}", srv


def detect_encoder_colour(h264_path: Path) -> tuple[str, str, float, str]:
    ffmpeg = shutil.which("ffmpeg")
    best = None
    for rng in ("pc", "tv"):
        for mat, tag in (("bt709", "bt709"), ("bt601", "smpte170m")):
            vf = (
                f"select=eq(n\\,0),scale=in_range={rng}:in_color_matrix={mat}:"
                "out_color_matrix=bt709:out_range=pc,format=rgb24,scale=32:16:flags=neighbor"
            )
            r = subprocess.run(
                [ffmpeg, "-v", "error", "-color_range", rng, "-colorspace", tag, "-f", "h264", "-i", str(h264_path),
                 "-vf", vf, "-frames:v", "1", "-f", "rawvideo", "-"],
                capture_output=True,
            )
            px = r.stdout
            if r.returncode or len(px) < 32 * 16 * 3:
                continue
            err = 0.0
            for i, want in enumerate(CAL_PATCHES):
                o = (((i // 4) * 8 + 4) * 32 + (i % 4) * 8 + 4) * 3
                err += sum(abs(px[o + k] - want[k]) for k in range(3)) / 3
            err /= len(CAL_PATCHES)
            if best is None or err < best[2]:
                best = (rng, mat, err, tag)
    return best or ("tv", "bt709", 0.0, "bt709")


def build_proof_sheet(mp4_path: Path, proof_jpg: Path, duration: float) -> None:
    ffmpeg = shutil.which("ffmpeg")
    timestamps = [0.65, 1.65, 3.60, 7.25, 10.95, 13.65, 16.75, 19.10, 21.85, 25.85, 31.45, 36.20]
    timestamps = [t for t in timestamps if t < duration - 0.1]
    cols = 3
    rows = (len(timestamps) + cols - 1) // cols
    sheet = Image.new("RGB", (640 * cols, 360 * rows))
    with tempfile.TemporaryDirectory() as td:
        for idx, ts in enumerate(timestamps):
            f_jpg = Path(td) / f"p_{idx}.jpg"
            subprocess.run(
                [ffmpeg, "-y", "-v", "error", "-ss", f"{ts:.2f}", "-i", str(mp4_path), "-frames:v", "1", "-q:v", "2", str(f_jpg)],
                check=True,
            )
            im = Image.open(f_jpg).resize((640, 360), Image.Resampling.LANCZOS)
            dr = ImageDraw.Draw(im)
            dr.rectangle([8, 326, 132, 352], fill=(20, 15, 10))
            dr.text((15, 332), f"MP4 t={ts:.2f}s", fill=(255, 240, 200))
            sheet.paste(im, ((idx % cols) * 640, (idx // cols) * 360))
    proof_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(proof_jpg, quality=92)


def encode_variant(h264_raw: Path, music_wav: Path, out_mp4: Path, tmp_dir: Path, *,
                   rng: str, mat: str, tag: str, fps: int, n_frames: int, clip_dur: float,
                   width: int, height: int, cfg: dict) -> dict:
    assert FILM_DIR not in out_mp4.parents and out_mp4.parent != FILM_DIR, (
        f"Refusing to write MP4 inside app/: {out_mp4}"
    )
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    vf = (
        f"select=gte(n\\,1),setpts=PTS-STARTPTS,"
        f"scale=in_range={rng}:in_color_matrix={mat}:out_color_matrix=bt709:out_range=tv,"
        "format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    )
    af = f"volume=1.5dB,afade=t=out:st={max(0.0, clip_dur - 0.35):.3f}:d=0.350"
    tmp_mp4 = tmp_dir / f"mux_{out_mp4.stem}.mp4"
    cmd = [
        ffmpeg, "-y", "-v", "error",
        "-color_range", rng, "-colorspace", tag, "-r", str(fps), "-f", "h264", "-i", str(h264_raw),
        "-i", str(music_wav),
        "-vf", vf, "-af", af,
        "-frames:v", str(n_frames),
        "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", str(cfg["crf"]),
        "-g", str(cfg["gop"]), "-bf", "2", "-pix_fmt", "yuv420p",
    ]
    if cfg.get("maxrate"):
        cmd += ["-maxrate", cfg["maxrate"], "-bufsize", cfg["bufsize"]]
    cmd += [
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
        "-c:a", "aac", "-b:a", cfg["audio_br"], "-ar", "48000",
        "-t", f"{clip_dur:.3f}", "-movflags", "+faststart", str(tmp_mp4),
    ]
    subprocess.run(cmd, check=True)
    shutil.move(str(tmp_mp4), str(out_mp4))

    probe_raw = subprocess.check_output(
        [ffprobe, "-v", "error", "-show_entries",
         "stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration,size,bit_rate",
         "-of", "json", str(out_mp4)],
        text=True,
    )
    probe = json.loads(probe_raw)
    v_stream = next(s for s in probe["streams"] if s["codec_name"] == "h264")
    a_stream = next(s for s in probe["streams"] if s["codec_name"] == "aac")
    assert int(v_stream["width"]) == width and int(v_stream["height"]) == height, f"Bad resolution: {v_stream}"
    assert int(v_stream["nb_frames"]) == n_frames, f"Frame count {v_stream['nb_frames']} != {n_frames}"
    return {
        "output_mp4": str(out_mp4),
        "size_mb": round(int(probe["format"]["size"]) / (1024 * 1024), 2),
        "bitrate_mbps": round(int(probe["format"]["bit_rate"]) / 1e6, 2),
        "duration_s": round(float(probe["format"]["duration"]), 3),
        "resolution": f"{width}x{height}",
        "fps": fps,
        "nb_frames": int(v_stream["nb_frames"]),
        "audio": f"{a_stream['codec_name']} {a_stream['sample_rate']}Hz {a_stream['channels']}ch",
    }


def render_mp4(targets: list[tuple[str, Path, dict]], width: int = 1920, height: int = 1080,
               fps: int = 60, duration: float = 38.00, season: str = "all",
               proof_jpg: Path | None = None, *, ignore_local_cast: bool = False,
               extra_query: dict[str, str] | None = None,
               entry: str = "journey.html", album: dict | None = None) -> dict:
    upload_state: dict = {}
    port, chunk_path, srv = start_chunk_server(FILM_DIR, upload_state, ignore_local_cast=ignore_local_cast)
    t_start = time.perf_counter()

    try:
        with tempfile.TemporaryDirectory(prefix="papercraft_mp4_") as tmp_dir_str:
            tmp_dir = Path(tmp_dir_str)
            h264_raw = tmp_dir / "video_raw.h264"
            music_wav = tmp_dir / "score_48k.wav"

            with sync_playwright() as p:
                browser = launch_chromium(p, headless=True)
                page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
                errs: list[str] = []
                page.on("console", lambda m: errs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))

                q_params = {"capture": "1", "size": f"{width}x{height}", "season": season}
                if extra_query:
                    q_params.update(extra_query)
                if album is not None:
                    page.add_init_script("window.__filmAlbum = " + json.dumps(album))
                url = f"http://127.0.0.1:{port}/{entry}?{urlencode(q_params)}"
                page.goto(url, wait_until="domcontentloaded")
                deadline = time.time() + 30.0
                while time.time() < deadline:
                    if errs:
                        raise RuntimeError(f"Page errors during load: {errs}")
                    if page.evaluate("() => Boolean(window.__papercraft?.ready && (window.__papercraft.film || window.__fourSeasonsDebug))"):
                        break
                    page.wait_for_timeout(120)
                else:
                    raise TimeoutError("Timed out waiting for papercraft ready")

                ui_check = page.evaluate("""() => ({
                  hud: !!document.getElementById('director-studio-hud'),
                  loader: !!document.getElementById('seasons-loading'),
                  wipe: !!document.getElementById('cotton-page-turn'),
                  safe: !!document.getElementById('papercraft-safe'),
                  hint: !!document.getElementById('hint'),
                  duration: (window.__papercraft.film || window.__fourSeasonsDebug).duration,
                })""")
                assert not any([ui_check["hud"], ui_check["loader"], ui_check["wipe"], ui_check["safe"], ui_check["hint"]]), (
                    f"Unwanted UI element present: {ui_check}"
                )
                clip_dur = duration if season == "all" else float(ui_check["duration"])
                n_frames = round(clip_dur * fps)

                with open(h264_raw, "wb") as fp:
                    upload_state["fp"] = fp
                    upload_state["seq"] = 0
                    enc_info = page.evaluate(
                        """async ({ W, H, fps, nFrames, uploadUrl, cal }) => {
                          await document.fonts.ready;
                          const P = window.__papercraft, D = P.film || window.__fourSeasonsDebug;
                          const glCanvas = document.querySelector('canvas');
                          const comp = new OffscreenCanvas(W, H);
                          const ctx = comp.getContext('2d', { alpha: false });

                          let chosenCfg = null, chosenQp = null;
                          for (const [codec, qp, br] of [
                            ['avc1.64002a', 13, null],
                            ['avc1.64002a', null, 32_000_000],
                            ['avc1.640028', null, 28_000_000],
                            ['avc1.42002a', null, 28_000_000],
                          ]) {
                            const cfg = {
                              codec, width: W, height: H, framerate: fps, avc: { format: 'annexb' },
                              latencyMode: 'quality',
                              ...(qp != null ? { bitrateMode: 'quantizer' } : { bitrate: br, bitrateMode: 'variable' }),
                            };
                            try {
                              const sup = await VideoEncoder.isConfigSupported(cfg);
                              if (sup && sup.supported) { chosenCfg = cfg; chosenQp = qp; break; }
                            } catch {}
                          }
                          if (!chosenCfg) throw new Error('No supported WebCodecs H.264 configuration');

                          let encErr = null, pending = [], pendingBytes = 0, seq = 0;
                          const flushChunks = async () => {
                            if (!pending.length) return;
                            const merged = new Uint8Array(pendingBytes);
                            let off = 0;
                            for (const c of pending) { merged.set(c, off); off += c.byteLength; }
                            pending = []; pendingBytes = 0;
                            const resp = await fetch(`${uploadUrl}/${seq}`, { method: 'POST', body: merged });
                            if (!resp.ok) throw new Error('Chunk upload HTTP ' + resp.status);
                            seq++;
                          };

                          const enc = new VideoEncoder({
                            output: (chunk) => {
                              const buf = new Uint8Array(chunk.byteLength);
                              chunk.copyTo(buf);
                              pending.push(buf);
                              pendingBytes += buf.byteLength;
                            },
                            error: (e) => { encErr = String(e); },
                          });
                          enc.configure(chosenCfg);
                          const frameUs = Math.round(1e6 / fps);
                          const gop = Math.max(1, Math.round(fps / 2));
                          const opts = (key) => (chosenQp != null ? { keyFrame: key, avc: { quantizer: chosenQp } } : { keyFrame: key });

                          cal.forEach(([r, g, b], i) => {
                            ctx.fillStyle = `rgb(${r},${g},${b})`;
                            ctx.fillRect((i % 4) * (W / 4), Math.floor(i / 4) * (H / 2), W / 4 + 1, H / 2 + 1);
                          });
                          const calVf = new VideoFrame(comp, { timestamp: 0, duration: frameUs });
                          enc.encode(calVf, opts(true));
                          calVf.close();

                          P.restart();
                          P.step(0, fps);
                          for (let i = 0; i < nFrames; i++) {
                            if (encErr) throw new Error(encErr);
                            if (i > 0) P.step(1 / fps, fps);
                            ctx.drawImage(glCanvas, 0, 0, W, H);
                            D.drawOverlay2D?.(ctx, W, H);
                            const vf = new VideoFrame(comp, { timestamp: Math.round((i + 1) * 1e6 / fps), duration: frameUs });
                            enc.encode(vf, opts((i % gop) === 0));
                            vf.close();
                            while (enc.encodeQueueSize > 10) await new Promise((r) => setTimeout(r, 1));
                            if (pendingBytes >= 1048576) await flushChunks();
                          }
                          await enc.flush();
                          enc.close();
                          if (encErr) throw new Error(encErr);
                          await flushChunks();

                          const audioRes = await P.renderAudio(nFrames / fps, { sampleRate: 48000 });
                          return {
                            codec: chosenCfg.codec, qp: chosenQp, frames: nFrames,
                            endTime: +P.time.toFixed(3), musicWavB64: audioRes.musicWavB64,
                          };
                        }""",
                        {
                            "W": width, "H": height, "fps": fps, "nFrames": n_frames,
                            "uploadUrl": f"http://127.0.0.1:{port}{chunk_path}", "cal": CAL_PATCHES,
                        },
                    )
                    upload_state["fp"] = None

                if errs:
                    raise RuntimeError(f"Runtime errors during capture: {errs}")
                assert enc_info["musicWavB64"], "Missing rendered 48kHz music WAV!"
                music_wav.write_bytes(base64.b64decode(enc_info["musicWavB64"]))
                browser.close()

            rng, mat, cal_err, tag = detect_encoder_colour(h264_raw)
            outputs = {}
            for key, out_mp4, cfg in targets:
                outputs[key] = encode_variant(
                    h264_raw, music_wav, out_mp4, tmp_dir,
                    rng=rng, mat=mat, tag=tag, fps=fps, n_frames=n_frames,
                    clip_dur=clip_dur, width=width, height=height, cfg=cfg,
                )

            primary_mp4 = (outputs.get("share") or next(iter(outputs.values())))["output_mp4"]
            if proof_jpg:
                build_proof_sheet(Path(primary_mp4), proof_jpg, clip_dur)

            return {
                "outputs": outputs,
                "colour_calibration": {"range": rng, "matrix": mat, "mean_err": round(cal_err, 2)},
                "elapsed_s": round(time.perf_counter() - t_start, 2),
                "ui_clean_check": ui_check,
                "proof_sheet": str(proof_jpg) if proof_jpg else None,
            }
    finally:
        srv.shutdown()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--preset", choices=["both", "share", "master"], default="both")
    ap.add_argument("--out-share", type=Path, default=None)
    ap.add_argument("--out-master", type=Path, default=None)
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--duration", type=float, default=38.00)
    ap.add_argument("--season", choices=["all", "spring", "summer", "autumn", "winter"], default="all")
    ap.add_argument("--proof", type=Path, default=FILM_DIR / "frames/verify_4seasons/mp4_export_proof.jpg")
    ap.add_argument("--public", action="store_true", help="Ignore local cast.local.json and render public placeholder names")
    ap.add_argument("--no-names", action="store_true", help="Render universal dedication without character names")
    ap.add_argument("--sister", default=None, help="Override sister name for this export")
    ap.add_argument("--brother", default=None, help="Override brother name for this export")
    ap.add_argument("--dedication", default=None, help="Override dedication title for this export")
    args = ap.parse_args()

    is_desensitized = args.public or args.no_names or any(v is not None for v in (args.sister, args.brother, args.dedication))
    out_share = args.out_share or (PUBLIC_SHARE_OUT if is_desensitized else DEFAULT_SHARE_OUT)
    out_master = args.out_master or (PUBLIC_MASTER_OUT if is_desensitized else DEFAULT_MASTER_OUT)
    extra_query: dict[str, str] = {}
    if args.no_names:
        extra_query["noname"] = "1"
    if args.sister is not None:
        extra_query["sister"] = args.sister
    if args.brother is not None:
        extra_query["brother"] = args.brother
    if args.dedication is not None:
        extra_query["dedication"] = args.dedication

    targets: list[tuple[str, Path, dict]] = []
    if args.preset in ("both", "share"):
        targets.append(("share", out_share, PRESETS["share"]))
    if args.preset in ("both", "master"):
        targets.append(("master", out_master, PRESETS["master"]))

    summary = render_mp4(
        targets=targets, width=args.width, height=args.height,
        fps=args.fps, duration=args.duration, season=args.season, proof_jpg=args.proof,
        ignore_local_cast=is_desensitized, extra_query=extra_query,
    )
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
