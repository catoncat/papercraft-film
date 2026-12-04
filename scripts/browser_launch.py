#!/usr/bin/env python3
"""Cross-platform Playwright Chromium launcher for E2E verification and WebCodecs MP4 export.

Automatically selects macOS Chrome Metal GPU acceleration on Darwin while falling back cleanly
to standard GPU or SwiftShader Chromium on Linux/Windows/CI environments.
"""
from __future__ import annotations

import os
import platform
from typing import Any


def _parse_bool_env(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() not in ("0", "false", "no", "off")


def launch_chromium(playwright: Any, *, headless: bool | None = None) -> Any:
    """Launch a WebGL-capable Chromium/Chrome instance across macOS, Linux, and Windows."""
    use_headless = _parse_bool_env("PLAYWRIGHT_HEADLESS", True) if headless is None else headless
    channel_override = os.environ.get("PLAYWRIGHT_CHANNEL", "").strip()
    sys_name = platform.system()

    candidates: list[dict[str, Any]] = []
    if channel_override:
        args = ["--use-angle=metal", "--enable-gpu"] if sys_name == "Darwin" else ["--enable-gpu"]
        candidates.append({"channel": channel_override, "headless": use_headless, "args": args})
    elif sys_name == "Darwin":
        candidates.append({"channel": "chrome", "headless": use_headless, "args": ["--use-angle=metal", "--enable-gpu"]})
        candidates.append({"headless": use_headless, "args": ["--use-angle=metal", "--enable-gpu"]})
    else:
        candidates.append({"headless": use_headless, "args": ["--enable-gpu", "--ignore-gpu-blocklist"]})
        candidates.append({"headless": use_headless, "args": ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]})

    last_err: Exception | None = None
    for kwargs in candidates:
        try:
            return playwright.chromium.launch(**kwargs)
        except Exception as exc:  # pragma: no cover - fallback chain
            last_err = exc
    raise RuntimeError(f"Failed to launch Chromium on {sys_name}: {last_err}") from last_err
