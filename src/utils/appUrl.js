/**
 * Canonical Public Application URL helpers.
 * Uses VITE_APP_URL cleanly across auth redirects, canonical SEO links, and invoice references.
 */

export function isLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin || '');
}

export function getCanonicalAppOrigin(overrideUrl) {
  const browserOrigin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';

  if (!overrideUrl && browserOrigin && isLocalOrigin(browserOrigin)) {
    return browserOrigin.replace(/\/+$/, '');
  }

  const raw = String(
    overrideUrl !== undefined
      ? overrideUrl
      : import.meta.env.VITE_APP_URL || browserOrigin || ''
  ).trim();

  if (!raw) return '';

  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    // Keep only protocol + host (prevent accidental subpath duplication from trailing paths)
    if (!isLocalOrigin(parsed.origin) && parsed.protocol !== 'https:') {
      return `https://${parsed.host}`;
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return browserOrigin ? browserOrigin.replace(/\/+$/, '') : '';
  }
}

export function buildAppUrl(path = '/', overrideOrigin) {
  const origin = getCanonicalAppOrigin(overrideOrigin);
  const cleanPath = String(path || '/').startsWith('/') ? String(path || '/') : `/${path}`;
  if (!origin) return cleanPath;
  return `${origin}${cleanPath}`;
}
