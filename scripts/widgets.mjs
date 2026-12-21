// Liste des widgets : chaque dossier widgets/<catégorie>/edge-<nom>/ qui contient un manifest.json.
// Ajouter un widget = créer son dossier dans la bonne catégorie ; les scripts le trouvent seuls.
// Un widget dont l'identifiant ne commence pas par com.edgehub. est personnel : ni construit, ni empaqueté, ni installé.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** [{ name: 'edge-mixer', category: 'audio', dir: 'widgets/audio/edge-mixer' }, …], dans l'ordre alphabétique. */
export function widgets() {
  const out = [];
  const base = join(ROOT, 'widgets');
  for (const category of readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
    for (const name of readdirSync(join(base, category), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
      const manifest = join(base, category, name, 'manifest.json');
      if (/^edge-[a-z0-9-]+$/.test(name) && existsSync(manifest) && String(JSON.parse(readFileSync(manifest, 'utf8')).id).startsWith('com.edgehub.')) {
        out.push({ name, category, dir: `widgets/${category}/${name}` });
      }
    }
  }
  const seen = new Set();
  for (const w of out) {
    if (seen.has(w.name)) throw new Error(`${w.name} existe dans deux catégories`);
    seen.add(w.name);
  }
  return out;
}
