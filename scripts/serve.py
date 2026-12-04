#!/usr/bin/env python3
"""No-cache local static preview server for papercraft-film (`app/`)."""
from __future__ import annotations

import argparse
import functools
import http.server
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
APP_DIR = REPO_ROOT / "app"


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/seasons/cast.local.json" and not Path(self.translate_path(clean_path)).is_file():
            body = b"{}\n"
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


class BigQueueServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    request_queue_size = 128


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=18766)
    ap.add_argument("--dir", type=Path, default=APP_DIR)
    args = ap.parse_args()

    handler = functools.partial(NoCacheHandler, directory=str(args.dir))
    with BigQueueServer((args.host, args.port), handler) as httpd:
        print(f"Serving {args.dir} at http://{args.host}:{args.port}/", flush=True)
        print(f"  Interactive (Mobile/Desktop): http://{args.host}:{args.port}/play.html", flush=True)
        print(f"  4-Season Film (38s Panorama): http://{args.host}:{args.port}/journey.html", flush=True)
        httpd.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
