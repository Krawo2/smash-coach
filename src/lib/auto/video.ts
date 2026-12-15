/**
 * Video-Hilfen: HUD-Bereiche, Frame-Sampling per Seek, Standbilder für die KI.
 */
import type { Sample } from './timeline';
import { MAX_INK, MIN_INK, preprocess, recognizePercent } from './ocr';

/** Rechteck relativ zur Videogröße (0–1) */
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HudCalibration {
  p1: Region;
  p2: Region;
}

/** Startwerte für ein 1-gegen-1 in Ultimate (16:9, Standard-HUD). Muss meist angepasst werden. */
export const DEFAULT_CALIBRATION: HudCalibration = {
  p1: { x: 0.315, y: 0.855, w: 0.085, h: 0.075 },
  p2: { x: 0.6, y: 0.855, w: 0.085, h: 0.075 },
};

const CAL_KEY = 'smash-coach.hudCalibration';

export function loadCalibration(): HudCalibration {
  try {
    const raw = localStorage.getItem(CAL_KEY);
    if (raw) {
      const c = JSON.parse(raw) as HudCalibration;
      if (c?.p1 && c?.p2) return c;
    }
  } catch {
    /* ignorieren */
  }
  return DEFAULT_CALIBRATION;
}

export function saveCalibration(c: HudCalibration) {
  try {
    localStorage.setItem(CAL_KEY, JSON.stringify(c));
  } catch {
    /* ignorieren */
  }
}

export function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (Math.abs(video.currentTime - t) < 0.001 && video.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error('Video konnte nicht gelesen werden.'));
    };
    const cleanup = () => {
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', fail);
    };
    video.addEventListener('seeked', done);
    video.addEventListener('error', fail);
    video.currentTime = t;
  });
}

function regionPx(video: HTMLVideoElement, r: Region) {
  const W = video.videoWidth;
  const H = video.videoHeight;
  return { sx: r.x * W, sy: r.y * H, sw: r.w * W, sh: r.h * H };
}

/** Liest beide Anzeigen im aktuellen Frame */
export async function readFrame(
  video: HTMLVideoElement,
  cal: HudCalibration,
  canvases: { p1: HTMLCanvasElement; p2: HTMLCanvasElement },
) {
  const out: { p1: Awaited<ReturnType<typeof recognizePercent>>; p2: Awaited<ReturnType<typeof recognizePercent>> } = {
    p1: { value: null, text: '', confidence: 0 },
    p2: { value: null, text: '', confidence: 0 },
  };
  for (const side of ['p1', 'p2'] as const) {
    const { sx, sy, sw, sh } = regionPx(video, cal[side]);
    const ink = preprocess(video, sx, sy, sw, sh, canvases[side]);
    // Menüs, Übergänge, Schwarzbilder: keine Ziffern im Rahmen → gar nicht erst lesen
    out[side] = ink < MIN_INK || ink > MAX_INK ? { value: null, text: '', confidence: 0 } : await recognizePercent(canvases[side]);
  }
  return out;
}

export interface SampleProgress {
  done: number;
  total: number;
  t: number;
  last: Sample;
}

/** Tastet das Video im Abstand 1/fps ab und liest die Prozentanzeigen */
export async function sampleVideo(
  video: HTMLVideoElement,
  cal: HudCalibration,
  opts: { fps: number; from?: number; to?: number; signal?: AbortSignal; onProgress?: (p: SampleProgress) => void },
): Promise<Sample[]> {
  const from = opts.from ?? 0;
  const to = Math.min(opts.to ?? video.duration, video.duration);
  const step = 1 / opts.fps;
  const total = Math.max(1, Math.floor((to - from) / step) + 1);
  const canvases = { p1: document.createElement('canvas'), p2: document.createElement('canvas') };
  const samples: Sample[] = [];
  video.pause();
  for (let i = 0; i < total; i++) {
    if (opts.signal?.aborted) break;
    const t = Math.min(to, from + i * step);
    await seek(video, t);
    const r = await readFrame(video, cal, canvases);
    const s: Sample = { t, p1: r.p1.value, p2: r.p2.value };
    samples.push(s);
    opts.onProgress?.({ done: i + 1, total, t, last: s });
  }
  return samples;
}

/** Standbild als JPEG (Base64 ohne Präfix) für die KI */
export async function captureJpeg(video: HTMLVideoElement, t: number, maxWidth = 768, quality = 0.75): Promise<string> {
  await seek(video, t);
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext('2d')!.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality).split(',')[1];
}

/** Gleichmäßig verteilte Zeitpunkte in einem Moment */
export function frameTimes(t: number, tEnd: number, count: number, duration: number): number[] {
  const a = Math.max(0, t);
  const b = Math.min(duration, Math.max(tEnd, a + 1));
  if (count <= 1) return [a];
  return Array.from({ length: count }, (_, i) => +(a + ((b - a) * i) / (count - 1)).toFixed(2));
}
