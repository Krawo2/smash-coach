export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const today = (): string => new Date().toISOString().slice(0, 10);

/** "1:23" / "83" / "1:02:03" → Sekunden */
export function parseTime(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  const parts = s.split(':').map((p) => Number(p));
  if (parts.some((p) => Number.isNaN(p) || p < 0)) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function formatTime(sec: number | null): string {
  if (sec == null) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** VOD-Link mit Zeitstempel (YouTube & Twitch), sonst unverändert */
export function vodAt(url: string, sec: number | null): string {
  if (!url || sec == null) return url;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      u.searchParams.set('t', `${Math.floor(sec)}s`);
      return u.toString();
    }
    if (host.endsWith('twitch.tv')) {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      u.searchParams.set('t', `${h}h${m}m${s}s`);
      return u.toString();
    }
  } catch {
    /* ungültige URL */
  }
  return url;
}

export const pct = (n: number, d: number): string => (d === 0 ? '–' : `${Math.round((n / d) * 100)} %`);
