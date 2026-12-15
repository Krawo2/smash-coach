import { getCharacter } from '../data/characters';

/** Farbiges Kürzel statt offizieller Artworks (keine geschützten Assets) */
export function CharBadge({ id, size = 28 }: { id: string | null | undefined; size?: number }) {
  const ch = getCharacter(id);
  if (!ch) return <span className="badge badge-empty" style={{ width: size, height: size }}>?</span>;
  const initials = ch.name
    .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  const light = isLight(ch.color);
  return (
    <span
      className="badge"
      title={ch.name}
      style={{ width: size, height: size, background: ch.color, color: light ? '#111' : '#fff', fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

export function CharLabel({ id }: { id: string | null | undefined }) {
  const ch = getCharacter(id);
  return (
    <span className="char-label">
      <CharBadge id={id} size={22} />
      {ch?.name ?? '–'}
    </span>
  );
}
