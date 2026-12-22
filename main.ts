// Senja Kart GP — hand-in program. Copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with
// the kit library, byte for byte as the gate rebuilds it.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 }
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('senja-kart-gp: wrote game/, screenshots/ and dossier.json (' +
            dossier.length + ' bytes) to ' + out);
