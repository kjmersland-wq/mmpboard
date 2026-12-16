"""Local server for the Python functions in api/mmp (Vercel runs them in production).

    python3 scripts/dev-python.py          # serves http://127.0.0.1:5328/api/mmp/<name>
    PY_API_URL=http://127.0.0.1:5328 npm run dev

Reads .env.local so it sees the same variables as the Next.js app.
"""

import importlib.util
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

for name in (".env", ".env.local"):
    path = ROOT / name
    if path.exists():
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def load(name: str):
    file = ROOT / "api" / "mmp" / f"{name}.py"
    if not file.exists():
        return None
    spec = importlib.util.spec_from_file_location(f"api_mmp_{name}", file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.handler


class Router(BaseHTTPRequestHandler):
    def _dispatch(self, method: str):
        prefix = "/api/mmp/"
        path = self.path.split("?", 1)[0]
        handler = load(path[len(prefix):]) if path.startswith(prefix) else None
        if handler is None or not hasattr(handler, method):
            self.send_error(404)
            return
        # Run the function's handler on this connection.
        self.__class__ = type("Bound", (handler,), {})
        getattr(self, method)()

    def do_GET(self):
        self._dispatch("do_GET")

    def do_POST(self):
        self._dispatch("do_POST")


if __name__ == "__main__":
    port = int(os.environ.get("PY_PORT", "5328"))
    print(f"Python functions on http://127.0.0.1:{port}/api/mmp/")
    ThreadingHTTPServer(("127.0.0.1", port), Router).serve_forever()
