/**
 * Live-Analyse: geteilter Browser-Tab (z. B. YouTube) oder Capture-Karte.
 * Die Bilder kommen als MediaStream; die Zeit im Video wird über eine Uhr mitgeführt,
 * die bei Pausen (Standbild) anhält.
 */

export type LiveSource = 'tab' | 'camera';

/** Geteilten Tab/Fenster anfordern. Der Browser fragt den Nutzer, was geteilt wird. */
export async function requestTabStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Bildschirmaufnahme wird hier nicht unterstützt. Nutze Chrome, Edge oder Firefox am PC oder die Desktop-App unter Windows.');
  }
  const options = {
    video: { frameRate: { ideal: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    audio: false,
    // nur Hinweise an den Browser; nicht jeder kennt sie
    preferCurrentTab: false,
    selfBrowserSurface: 'exclude',
    surfaceSwitching: 'include',
  } as DisplayMediaStreamOptions;
  return navigator.mediaDevices.getDisplayMedia(options);
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'videoinput');
}

export async function requestCameraStream(deviceId?: string): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Dieser Browser erlaubt keinen Zugriff auf Kameras/Capture-Karten.');
  }
  return navigator.mediaDevices.getUserMedia({
    video: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
    audio: false,
  });
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

/**
 * Taktgeber in einem Worker: Timer in Workern werden in Hintergrund-Tabs weniger
 * stark gebremst als im Hauptthread.
 */
export function createTicker(intervalMs: number, onTick: () => void): () => void {
  try {
    const src = `let id=null;onmessage=(e)=>{clearInterval(id);if(e.data>0)id=setInterval(()=>postMessage(0),e.data)}`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = onTick;
    worker.postMessage(intervalMs);
    return () => {
      worker.postMessage(0);
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  } catch {
    const id = window.setInterval(onTick, intervalMs);
    return () => window.clearInterval(id);
  }
}

// ---------- Uhr mit Pausen-Erkennung (reine Funktionen, getestet) ----------

export interface ClockState {
  /** aktuelle Position im Video (Sekunden) */
  videoTime: number;
  /** wie viele Takte in Folge das Bild unverändert war */
  staticStreak: number;
  /** Zeit, die während der laufenden Standbild-Serie schon gezählt wurde */
  pendingStatic: number;
  paused: boolean;
}

export const STATIC_TICKS_FOR_PAUSE = 3;

export function startClock(startAt: number): ClockState {
  return { videoTime: startAt, staticStreak: 0, pendingStatic: 0, paused: false };
}

/**
 * Uhr um einen Takt weiterstellen. `dt` = echte Sekunden seit dem letzten Takt.
 * Bleibt das Bild mehrere Takte gleich, gilt das Video als pausiert: Die schon
 * gezählte Zeit dieser Serie wird zurückgenommen und die Uhr steht.
 */
export function tickClock(s: ClockState, dt: number, speed: number, isStatic: boolean, detectPause = true): ClockState {
  const step = Math.max(0, dt) * speed;
  if (!detectPause || !isStatic) {
    return { videoTime: s.videoTime + step, staticStreak: 0, pendingStatic: 0, paused: false };
  }
  const streak = s.staticStreak + 1;
  if (streak >= STATIC_TICKS_FOR_PAUSE) {
    return { videoTime: s.videoTime - s.pendingStatic, staticStreak: streak, pendingStatic: 0, paused: true };
  }
  return { videoTime: s.videoTime + step, staticStreak: streak, pendingStatic: s.pendingStatic + step, paused: false };
}

/**
 * Anzahl der Pixel zweier Mini-Bilder (Graustufen, gleiche Länge), die sich um mehr als
 * `threshold` Helligkeitsstufen unterscheiden. Ohne Vergleichsbild: alle Pixel.
 */
export function changedPixels(a: Uint8Array | null, b: Uint8Array, threshold = 6): number {
  if (!a || a.length !== b.length) return b.length;
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > threshold) n++;
  return n;
}

/**
 * Ein pausiertes Video liefert pixelgleiche Bilder. Schon wenige veränderte Pixel
 * (kleine Figuren, Animationen) zählen als laufendes Video.
 */
export const STATIC_MAX_CHANGED = 2;

export const THUMB_W = 64;
export const THUMB_H = 36;

/** Mini-Bild (64×36 Graustufen) des aktuellen Video-Frames für die Pausen-Erkennung */
export function thumbnail(video: HTMLVideoElement, canvas: HTMLCanvasElement): Uint8Array {
  canvas.width = THUMB_W;
  canvas.height = THUMB_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(video, 0, 0, THUMB_W, THUMB_H);
  const d = ctx.getImageData(0, 0, THUMB_W, THUMB_H).data;
  const out = new Uint8Array(THUMB_W * THUMB_H);
  for (let i = 0; i < out.length; i++) out[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  return out;
}

// ---------- Bildspeicher für die KI-Prüfung ----------

export interface StoredFrame {
  t: number;
  /** JPEG als Base64 (ohne data:-Präfix) */
  data: string;
}

/** Hält verkleinerte JPEGs der Live-Sitzung, damit Claude Momente später ansehen kann */
export class FrameStore {
  private frames: StoredFrame[] = [];
  /** Standard: 1800 Bilder ≈ 30 min bei 1 Bild/s, ca. 60–90 MB */
  constructor(private readonly max = 1800) {}

  get size() {
    return this.frames.length;
  }

  add(t: number, data: string) {
    this.frames.push({ t, data });
    if (this.frames.length > this.max) this.frames.shift();
  }

  clear() {
    this.frames = [];
  }

  /** Frame mit der kleinsten Zeitdifferenz (höchstens maxGap Sekunden entfernt) */
  nearest(t: number, maxGap = 3): StoredFrame | null {
    return nearestFrame(this.frames, t, maxGap);
  }

  jpegsAt(times: number[]): { data: string[]; times: number[] } {
    const data: string[] = [];
    const used: number[] = [];
    const seen = new Set<StoredFrame>();
    for (const t of times) {
      const f = this.nearest(t);
      if (!f || seen.has(f)) continue;
      seen.add(f);
      data.push(f.data);
      used.push(f.t);
    }
    return { data, times: used };
  }
}

export function nearestFrame<T extends { t: number }>(frames: T[], t: number, maxGap: number): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const f of frames) {
    const d = Math.abs(f.t - t);
    if (d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best && bestD <= maxGap ? best : null;
}

/**
 * Aktuelles Videobild als JPEG (Base64). Bewusst synchron per toDataURL: toBlob wird in
 * Chrome bei verdecktem Fenster stark verzögert.
 */
export function videoToJpeg(video: HTMLVideoElement, maxWidth = 640, quality = 0.7): string {
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext('2d')!.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality).split(',')[1];
}
