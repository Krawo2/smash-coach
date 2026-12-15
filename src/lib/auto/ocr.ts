/**
 * Liest die Prozentanzeige aus einem Bildausschnitt (tesseract.js, lokal im Browser).
 * Worker, WASM-Kern und Sprachdaten liefert die App selbst aus (public/ocr).
 */
import { createWorker, PSM, OEM, type Worker } from 'tesseract.js';
import { parsePercentText } from './timeline';

let workerPromise: Promise<Worker> | null = null;

function ocrBase(): string {
  return new URL('ocr/', document.baseURI).href;
}

export function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    const base = ocrBase();
    workerPromise = (async () => {
      const worker = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: `${base}worker.min.js`,
        corePath: base,
        langPath: base.replace(/\/$/, ''),
        gzip: true,
        workerBlobURL: false,
        cacheMethod: 'none',
      });
      await worker.setParameters({
        tessedit_char_whitelist: '0123456789.%',
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
      });
      return worker;
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

export async function terminateOcr() {
  if (!workerPromise) return;
  const w = await workerPromise.catch(() => null);
  workerPromise = null;
  await w?.terminate();
}

/**
 * Bereitet den Ausschnitt für die OCR auf: hochskalieren, helle (farbige) Ziffern
 * schwarz auf weißem Grund. Die Ultimate-Ziffern sind hell mit dunkler Kontur und
 * färben sich mit steigendem Schaden von Weiß über Gelb nach Rot.
 */
/**
 * Gibt den Anteil der Ziffern-Pixel (0–1) zurück. Fast leere oder fast volle Ausschnitte
 * enthalten keine Prozentanzeige (Menüs, Übergänge) und müssen nicht gelesen werden.
 */
export function preprocess(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, out: HTMLCanvasElement): number {
  const targetH = 72;
  const scale = targetH / Math.max(1, sh);
  out.width = Math.max(8, Math.round(sw * scale));
  out.height = targetH;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height);
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  let fgCount = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const max = Math.max(r, g, b);
    // hell genug (auch tiefes Rot bei hohen Prozent: Rotkanal hoch)
    const fg = max >= 150 && (r >= 140 || g >= 150);
    if (fg) fgCount++;
    const v = fg ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // weißer Rand hilft tesseract
  const padded = document.createElement('canvas');
  padded.width = out.width + 24;
  padded.height = out.height + 24;
  const pctx = padded.getContext('2d')!;
  pctx.fillStyle = '#fff';
  pctx.fillRect(0, 0, padded.width, padded.height);
  pctx.drawImage(out, 12, 12);
  out.width = padded.width;
  out.height = padded.height;
  ctx.drawImage(padded, 0, 0);
  return fgCount / Math.max(1, d.length / 4);
}

/** Zwischen diesen Anteilen an Ziffern-Pixeln lohnt sich die Texterkennung */
export const MIN_INK = 0.03;
export const MAX_INK = 0.6;

export interface OcrResult {
  value: number | null;
  text: string;
  confidence: number;
}

export async function recognizePercent(canvas: HTMLCanvasElement, minConfidence = 40): Promise<OcrResult> {
  const worker = await getOcrWorker();
  // Als Data-URL übergeben: tesseract.js wandelt Canvas sonst per toBlob um, und das
  // verzögert Chrome, solange das Fenster verdeckt ist (Live-Analyse neben YouTube).
  const { data } = await worker.recognize(canvas.toDataURL('image/png'));
  const text = data.text.trim();
  const value = data.confidence >= minConfidence ? parsePercentText(text) : null;
  return { value, text, confidence: data.confidence };
}
