/**
 * Resolve a media-relative path (e.g. `manifest.json`, `art/1_0.webp`) against Vite's base URL.
 * Works under both root (`/`) and relative (`./`) or subpath (`/tonka/`) deployments.
 */
export function resolveMediaUrl(relativePath: string, baseUrl?: string): string {
  const rawBase =
    baseUrl ??
    (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : './');

  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanRel = relativePath.replace(/^\/+/, '').replace(/^media\//, '');
  return `${normalizedBase}media/${cleanRel}`;
}
