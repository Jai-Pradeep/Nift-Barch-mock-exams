// Parsing of answer keys and image references (shared by CSV validation, the exam UI and scoring).

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

/** "A" / "b" / "A|C" / "A,C" → ['A','C'] ; returns null when any token is not a letter A–E. */
export function parseLetters(s) {
  const tokens = String(s ?? '')
    .toUpperCase()
    .replace(/OPTION[_\s]*/g, '')
    .split(/[|,;\s/]+/)
    .map((t) => t.replace(/[().]/g, '').trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  if (tokens.some((t) => !OPTION_LETTERS.includes(t))) return null;
  return [...new Set(tokens)].sort();
}

/**
 * Numerical key: "12" | "2.5|2.6" (alternatives) | "2.5..2.7" or "2.5:2.7" or "2.5 to 2.7" (inclusive range).
 * Returns [{min,max}, ...] or null when invalid.
 */
export function parseNumericalKey(s) {
  const parts = String(s ?? '').split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const out = [];
  for (const p of parts) {
    const m = p.match(/^(-?\d*\.?\d+)\s*(?:\.\.|:|to)\s*(-?\d*\.?\d+)$/i);
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      out.push({ min: Math.min(a, b), max: Math.max(a, b) });
    } else if (/^-?\d*\.?\d+$/.test(p)) {
      out.push({ min: Number(p), max: Number(p) });
    } else {
      return null;
    }
  }
  return out;
}

export const formatNumericalKey = (ranges) =>
  ranges.map((r) => (r.min === r.max ? String(r.min) : `${r.min} to ${r.max}`)).join(' or ');

const IMG_EXT = /\.(png|jpe?g|gif|svg|webp|bmp)(\?.*)?$/i;

/** Does an option / image_url value refer to an image? */
export function isImageRef(s) {
  const v = String(s ?? '').trim();
  if (!v || /\s/.test(v)) return /^img:/i.test(v);
  return /^img:/i.test(v) || /^data:image\//i.test(v) || IMG_EXT.test(v);
}

export const stripImgPrefix = (s) => String(s ?? '').trim().replace(/^img:\s*/i, '');

/** True for refs that can be loaded as-is by the browser (URL, data URI, absolute path). */
export const isDirectRef = (s) => /^(https?:\/\/|data:|\/)/i.test(stripImgPrefix(s));

/**
 * Resolve an image reference to something an <img src> can load:
 *  - an uploaded file (stored in the test as a data URL), matched by file name
 *  - a full URL / data URI / absolute path → as is
 *  - a bare file name → /images/<name> (files placed in the project's public/images folder)
 */
export function resolveImage(ref, images = {}) {
  const v = stripImgPrefix(ref);
  if (!v) return null;
  if (images[v]) return images[v];
  const base = v.split(/[\\/]/).pop();
  if (images[base]) return images[base];
  if (isDirectRef(v)) return v;
  return `/images/${v.replace(/^\.?\/?(images\/)?/, '')}`;
}
