"""POST /api/mmp/analytics: subscription metrics, forecast and insights.

Body: {"site_id": "...", "from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "base": "EUR",
       "rates": {"NOK": 11.7, ...}, "traffic": [{"day": "...", "pageviews": 0, "visitors": 0}]}
"""

import os
import sys
import traceback
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from mmp_analytics import http  # noqa: E402
from mmp_analytics.service import analytics  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if not http.authorized(self):
            return
        try:
            body = http.read_json(self)
            http.send_json(self, 200, analytics(body))
        except (KeyError, ValueError) as e:
            http.send_json(self, 400, {"error": f"Ugyldig forespørsel: {e}"})
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            http.send_json(self, 500, {"error": str(e)})
