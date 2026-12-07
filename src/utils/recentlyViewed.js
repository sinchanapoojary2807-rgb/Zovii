const RECENTLY_VIEWED_KEY = 'zovi_recently_viewed';
const MAX_RECENT_ITEMS = 8;

/**
 * Privacy-conscious browsing history storing only minimal product display metadata (zero PII).
 */
export function getRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function trackRecentlyViewed(product) {
  if (!product?.id || !product?.slug) return;
  try {
    const current = getRecentlyViewed().filter((p) => p.id !== product.id);
    const entry = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      brandName: product.brands?.name || product.brandName || '',
      price: product.pricing?.effectivePrice ?? 0,
      mrp: product.pricing?.mrp ?? 0,
      imageUrl: product.primaryImageUrl || '',
    };
    const next = [entry, ...current].slice(0, MAX_RECENT_ITEMS);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function clearRecentlyViewed() {
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // ignore
  }
}
