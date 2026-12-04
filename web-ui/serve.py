#!/usr/bin/env python3
"""serve.py — Local preview server for /heart/ static dist/ with .wasm & /api/geo."""

import http.server
import mimetypes
import os
import pathlib
import socketserver
import sys

mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/javascript", ".js")

WEB_UI_DIR = pathlib.Path(__file__).resolve().parent
DIST_DIR = WEB_UI_DIR / "dist"
SITE_LOGO = WEB_UI_DIR.parent / "site-root" / "logo.svg"


class ReuseTCPServer(socketserver.TCPServer):
    """TCPServer permitting rapid restart on the preview port."""

    allow_reuse_address = True


class Handler(http.server.SimpleHTTPRequestHandler):
    """Serve dist/ at both / and /heart/, plus local /api/geo fallback."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _serve_bytes(self, body: bytes, content_type: str, head_only: bool) -> None:
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _prepare_route(self, head_only: bool) -> bool:
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/api/geo":
            self._serve_bytes(b'{"ok":false}', "application/json; charset=utf-8", head_only)
            return True
        if clean_path == "/logo.svg" and SITE_LOGO.is_file():
            self._serve_bytes(SITE_LOGO.read_bytes(), "image/svg+xml", head_only)
            return True

        if clean_path.startswith("/heart/"):
            self.path = clean_path[len("/heart") :] or "/"
        elif clean_path == "/heart":
            self.path = "/"

        fs_path = self.translate_path(self.path)
        if not os.path.isdir(fs_path) and not os.path.isfile(fs_path):
            self.path = "/index.html"
        return False

    def do_GET(self):
        if not self._prepare_route(False):
            super().do_GET()

    def do_HEAD(self):
        if not self._prepare_route(True):
            super().do_HEAD()


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    with ReuseTCPServer(("127.0.0.1", port), Handler) as httpd:
        print(f"Preview: http://127.0.0.1:{port}/heart/")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
