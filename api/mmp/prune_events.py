"""GET/POST /api/mmp/prune_events: delete tracked events older than the retention period (25 months).

Called daily by Vercel Cron (with CRON_SECRET).
"""

import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from mmp_analytics import http  # noqa: E402
from mmp_analytics.retention import prune_events  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _run(self):
        if not http.authorized(self):
            return
        result = prune_events()
        http.send_json(self, 200 if result.get("ok") else 500, result)

    def do_GET(self):
        self._run()

    def do_POST(self):
        self._run()
