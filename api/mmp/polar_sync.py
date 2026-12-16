"""POST/GET /api/mmp/polar_sync: copy data from Polar into Supabase.

Called by Vercel Cron (with CRON_SECRET) and by the "Synk nå" button in the app.
"""

import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from mmp_analytics import http  # noqa: E402
from mmp_analytics.sync import run_sync  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _run(self):
        if not http.authorized(self):
            return
        result = run_sync()
        http.send_json(self, 200 if result.get("ok") else 502, result)

    def do_GET(self):
        self._run()

    def do_POST(self):
        self._run()
