// Kopiert die OCR-Dateien (tesseract.js-Worker, WASM-Kern, englische Ziffern-Daten)
// aus node_modules nach public/ocr, damit die App sie selbst ausliefert (kein CDN nötig).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const out = join(process.cwd(), 'public', 'ocr');
mkdirSync(out, { recursive: true });

const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));
const tess = pkgDir('tesseract.js');
const core = pkgDir('tesseract.js-core');
const lang = pkgDir('@tesseract.js-data/eng');

const files = [
  [join(tess, 'dist', 'worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].flatMap((n) => [
    [join(core, `${n}.wasm.js`), `${n}.wasm.js`],
    [join(core, `${n}.js`), `${n}.js`],
    [join(core, `${n}.wasm`), `${n}.wasm`],
  ]),
  [join(lang, '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
];

for (const [src, name] of files) {
  if (!existsSync(src)) {
    console.error(`OCR-Datei fehlt: ${src}`);
    process.exit(1);
  }
  copyFileSync(src, join(out, name));
}
console.log(`OCR-Dateien nach ${out} kopiert (${files.length}).`);
