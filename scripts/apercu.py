"""Serveur du simulateur : http://127.0.0.1:5500, sans cache pour voir chaque changement.

Widgets en plus, gardés hors de ce dossier : --extra nom=chemin (plusieurs fois possible).
Chaque widget est alors servi sur /nom/ et listé dans /sim-extra.json, que le simulateur lit au démarrage.
"""
import argparse, functools, http.server, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('--extra', action='append', default=[], help='nom=chemin du dossier d\'un widget')
args = ap.parse_args()
EXTRA = {}
for item in args.extra:
    name, _, path = item.partition('=')
    if name and path and name.replace('-', '').isalnum():
        EXTRA[name] = os.path.abspath(path)


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if self.path.split('?')[0] == '/sim-extra.json':
            body = json.dumps(sorted(EXTRA)).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def translate_path(self, path):
        parts = path.split('?')[0].split('#')[0].split('/')
        if len(parts) > 2 and parts[1] in EXTRA:
            rest = [p for p in parts[2:] if p not in ('', '.', '..')]
            return os.path.join(EXTRA[parts[1]], *rest)
        return super().translate_path(path)


http.server.ThreadingHTTPServer(('127.0.0.1', 5500), functools.partial(H, directory=ROOT)).serve_forever()
