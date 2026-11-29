// make.fun competition entrypoint: builds dossier and copies assets for submission
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-frontend.ts';

const HOME = import.meta.dirname;
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
mkdirSync(outDir, { recursive: true });
cpSync(join(HOME, 'app'), join(outDir, 'app'), { recursive: true });
cpSync(join(HOME, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  })
);
console.log('dossier written to', join(outDir, 'dossier.json'));
