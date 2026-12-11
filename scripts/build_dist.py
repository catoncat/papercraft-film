#!/usr/bin/env python3
"""Zero-dependency static distribution builder for papercraft-film (`app/` -> `dist/`).

Produces a clean, cache-busted, zero-404 static web bundle ready for Cloudflare Workers Assets,
Cloudflare Pages, GitHub Pages, or Vercel:
  - Excludes non-runtime files (`frames/`, `*.py`, `*.md`, `cast.local.example.json`, `props_report.json`)
  - Optionally copies `play.html` -> `index.html` (`--index play`, default) so the site root opens directly
  - Injects a single uniform cache-busting query (`?v=<tag>`) across HTML/importmap/JS/assets
  - Optionally rewrites Open Graph / Twitter image meta URLs to absolute URLs via `--site-url`
  - Writes a clean `seasons/cast.local.json` (`{}` by default, or custom names / `--no-names` / `--include-local-cast`)
    so pure static hosting NEVER logs a 404 on `cast.local.json`.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
APP_DIR = REPO_ROOT / "app"
DEFAULT_OUT = REPO_ROOT / "dist"

EXCLUDED_DIRS = {"frames", "__pycache__"}
EXCLUDED_SUFFIXES = {".py", ".pyc", ".md", ".mp4"}
EXCLUDED_NAMES = {".DS_Store", "cast.local.example.json", "cast.local.json", "props_report.json"}

# Matches relative JS/asset paths inside HTML & JS modules (avoids external URLs or query-already strings)
ASSET_RE = re.compile(
    r"""(?P<q>['"`])(?P<path>(?:\./|\.\./)[^'"`\s?]+?\.(?:js|webp|png|jpg|jpeg|mp3|json))(?P=q)"""
)
SOCIAL_META_IMG_RE = re.compile(
    r"""(<meta\s+(?:property="og:image"|name="twitter:image")\s+content=")\./([^"]+")"""
)


def compute_version_tag() -> str:
    try:
        sha = subprocess.check_output(
            ["git", "rev-parse", "--short=8", "HEAD"], cwd=REPO_ROOT, stderr=subprocess.DEVNULL, text=True
        ).strip()
        if sha:
            return sha
    except Exception:
        pass
    h = hashlib.sha256()
    for p in sorted(APP_DIR.rglob("*.js")):
        h.update(p.read_bytes())
    return h.hexdigest()[:8]


def should_copy(rel: Path, *, mobile_only: bool) -> bool:
    if any(part in EXCLUDED_DIRS for part in rel.parts):
        return False
    if rel.name in EXCLUDED_NAMES or rel.suffix.lower() in EXCLUDED_SUFFIXES:
        return False
    if mobile_only:
        # Slim bundle for play.html only: drop journey.html, film-only acts/HUD, and large PNG duplicates
        if rel.as_posix() in {
            "journey.html", "journey_4seasons.js", "poem_modes.js",
            "seasons/act1_spring.js", "seasons/act2_summer.js", "seasons/act3_autumn.js", "seasons/act4_winter.js",
            "seasons/panorama_bridges.js", "seasons/paper_plane_trail.js",
            "seasons/seasons_hud.js", "seasons/seasons_music.js", "seasons/enabled_acts.json",
        }:
            return False
        if rel.parts[:2] in {("assets", "poses"), ("assets", "props")} and rel.suffix.lower() in {".png", ".jpg"}:
            return False
    return True


def stamp_text(text: str, version: str) -> str:
    def _repl(m: re.Match[str]) -> str:
        path = m.group("path")
        # Never cache-bust cast.local.json or three.core.js (resolved internally by three.module.js)
        if path.endswith("cast.local.json") or path.endswith("three.core.js") or path.endswith("three.module.js"):
            return m.group(0)
        return f"{m.group('q')}{path}?v={version}{m.group('q')}"

    return ASSET_RE.sub(_repl, text)


def rewrite_social_meta_urls(html: str, site_url: str | None) -> str:
    if not site_url:
        return html
    origin = site_url.rstrip("/")
    return SOCIAL_META_IMG_RE.sub(rf"\1{origin}/\2", html)


def build_dist(
    out_dir: Path,
    *,
    index_mode: str = "play",
    mobile_only: bool = False,
    version: str | None = None,
    site_url: str | None = None,
    cast_override: dict | None = None,
    include_local_cast: bool = False,
) -> dict:
    ver = version or compute_version_tag()
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    copied = 0
    for src in sorted(APP_DIR.rglob("*")):
        if not src.is_file():
            continue
        rel = src.relative_to(APP_DIR)
        if not should_copy(rel, mobile_only=mobile_only):
            continue
        dst = out_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        # Stamp cache-busting query in authored HTML/JS (skip vendor three*.js)
        if rel.suffix.lower() in {".html", ".js"} and not rel.name.startswith("three."):
            rendered = stamp_text(src.read_text(encoding="utf-8"), ver)
            if rel.suffix.lower() == ".html":
                rendered = rewrite_social_meta_urls(rendered, site_url)
            dst.write_text(rendered, encoding="utf-8")
        else:
            shutil.copy2(src, dst)
        copied += 1

    # Write cast.local.json so pure static hosting returns 200 OK with zero 404 console errors
    cast_dst = out_dir / "seasons" / "cast.local.json"
    cast_dst.parent.mkdir(parents=True, exist_ok=True)
    if cast_override is not None:
        cast_dst.write_text(json.dumps(cast_override, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    elif include_local_cast and (APP_DIR / "seasons" / "cast.local.json").is_file():
        shutil.copy2(APP_DIR / "seasons" / "cast.local.json", cast_dst)
    else:
        cast_dst.write_text("{}\n", encoding="utf-8")
    copied += 1

    if index_mode == "play" and (out_dir / "play.html").is_file():
        shutil.copy2(out_dir / "play.html", out_dir / "index.html")
        copied += 1
    elif index_mode == "journey" and (out_dir / "journey.html").is_file():
        shutil.copy2(out_dir / "journey.html", out_dir / "index.html")
        copied += 1

    total_bytes = sum(p.stat().st_size for p in out_dir.rglob("*") if p.is_file())
    return {
        "out_dir": str(out_dir),
        "version": ver,
        "mobile_only": mobile_only,
        "index_mode": index_mode,
        "files": copied,
        "size_mb": round(total_bytes / (1024 * 1024), 2),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Output directory (default: dist/)")
    ap.add_argument("--index", choices=["play", "journey", "none"], default="play", help="Entry copied to index.html")
    ap.add_argument("--mobile-only", action="store_true", help="Build ultra-slim interactive play-only WebP bundle")
    ap.add_argument("--version", default=None, help="Explicit cache-busting tag (default: git short SHA)")
    ap.add_argument("--site-url", default=None, help="Public base URL for og:image / twitter:image meta tags")
    ap.add_argument("--include-local-cast", action="store_true", help="Bundle local app/seasons/cast.local.json")
    ap.add_argument("--sister", default=None, help="Bake custom sister name into dist cast.local.json")
    ap.add_argument("--brother", default=None, help="Bake custom brother name into dist cast.local.json")
    ap.add_argument("--no-names", action="store_true", help="Hide character names (show universal dedication)")
    args = ap.parse_args()

    cast_ov = None
    if args.no_names:
        cast_ov = {"noNames": True, "sister": "", "brother": "", "dedicationTitle": "致  闪闪发光的童年"}
    elif args.sister is not None or args.brother is not None:
        cast_ov = {}
        if args.sister is not None:
            cast_ov["sister"] = args.sister
        if args.brother is not None:
            cast_ov["brother"] = args.brother

    res = build_dist(
        args.out,
        index_mode=args.index,
        mobile_only=args.mobile_only,
        version=args.version,
        site_url=args.site_url,
        cast_override=cast_ov,
        include_local_cast=args.include_local_cast,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
