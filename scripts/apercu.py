"""Serveur du simulateur : http://127.0.0.1:5500, sans cache pour voir chaque changement.

Widgets en plus, gardés hors de ce dossier : --extra nom=chemin (plusieurs fois possible).
Chaque widget est alors servi sur /nom/ et listé dans /sim-extra.json, que le simulateur lit au démarrage.
Sans --extra, c'est le fichier local sim-extra.json (s'il existe) qui est servi.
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

# Widgets du dépôt : widgets/<catégorie>/edge-<nom>/, servis sur /edge-<nom>/ comme dans le Hub.
WIDGETS = {}
for cat in sorted(os.listdir(os.path.join(ROOT, 'widgets'))):
    base = os.path.join(ROOT, 'widgets', cat)
    if os.path.isdir(base):
        for name in os.listdir(base):
            if name.startswith('edge-') and os.path.isfile(os.path.join(base, name, 'manifest.json')):
                WIDGETS[name] = os.path.join(base, name)


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if EXTRA and self.path.split('?')[0] == '/sim-extra.json':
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
        where = EXTRA.get(parts[1]) or WIDGETS.get(parts[1]) if len(parts) > 2 else None
        if where:
            rest = [p for p in parts[2:] if p not in ('', '.', '..')]
            return os.path.join(where, *rest)
        return super().translate_path(path)


http.server.ThreadingHTTPServer(('127.0.0.1', 5500), functools.partial(H, directory=ROOT)).serve_forever()
