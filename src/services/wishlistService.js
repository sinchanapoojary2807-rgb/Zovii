import { resolveStorefrontImageUrl, requireClient, unwrap } from './baseService';
import { storefrontService } from './storefrontService';

const GUEST_WISHLIST_KEY = 'zovi_guest_wishlist';

export function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeGuestWishlist(items) {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function clearGuestWishlist() {
  try {
    localStorage.removeItem(GUEST_WISHLIST_KEY);
  } catch {
    // ignore
  }
}

export const wishlistService = {
  async mergeGuestWishlistAfterLogin(userId) {
    const guest = readGuestWishlist();
    if (!guest.length) return;
    const client = requireClient();
    let { data: wl } = await client.from('wishlists').select('id').eq('user_id', userId).maybeSingle();
    if (!wl) {
      wl = unwrap(await client.from('wishlists').insert({ user_id: userId }).select('id').single());
    }
    for (const entry of guest) {
      await client
        .from('wishlist_items')
        .upsert(
          { wishlist_id: wl.id, product_id: entry.product_id, variant_id: entry.variant_id || null },
          { onConflict: 'wishlist_id,product_id' }
        );
    }
    clearGuestWishlist();
  },

  async fetchAuthenticatedWishlist(userId) {
    const client = requireClient();
    let { data: wl, error } = await client.from('wishlists').select('id').eq('user_id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!wl) {
      wl = unwrap(await client.from('wishlists').insert({ user_id: userId }).select('id').single());
    }

    const rows = unwrap(
      await client
        .from('wishlist_items')
        .select(
          'id, product_id, variant_id, created_at, products(id, name, slug, status, brands(name), product_images(storage_path, public_url, is_primary, sort_order))'
        )
        .eq('wishlist_id', wl.id)
        .order('created_at', { ascending: false })
    );

    const productIds = rows.map((r) => r.product_id);
    const variantsRes = productIds.length
      ? await client.from('public_product_variants').select('*').in('product_id', productIds)
      : { data: [] };
    const variantsByProd = new Map();
    for (const v of variantsRes.data || []) {
      const list = variantsByProd.get(v.product_id) || [];
      list.push(v);
      variantsByProd.set(v.product_id, list);
    }

    const items = rows.map((r) => {
      const variants = variantsByProd.get(r.product_id) || [];
      const chosen = variants.find((v) => v.id === r.variant_id) || variants.find((v) => v.is_default) || variants[0] || null;
      const pricing = chosen ? storefrontService.getActiveVariantPrice(chosen) : { effectivePrice: 0, mrp: 0 };
      const imgs = [...(r.products?.product_images || [])].sort(
        (a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0)
      );
      return {
        id: r.id,
        product_id: r.product_id,
        variant_id: chosen?.id || r.variant_id,
        name: r.products?.name || 'Product',
        slug: r.products?.slug || '',
        brandName: r.products?.brands?.name || '',
        variantTitle: chosen?.title || '',
        unitPrice: pricing.effectivePrice,
        mrp: pricing.mrp,
        inStock: variants.some((v) => Number(v.available_qty || 0) > 0),
        imageUrl: imgs[0] ? resolveStorefrontImageUrl(imgs[0].storage_path, imgs[0].public_url) : '',
      };
    });

    return { wishlistId: wl.id, items };
  },

  async addAuthWishlistItem(wishlistId, productId, variantId = null) {
    const client = requireClient();
    return unwrap(
      await client
        .from('wishlist_items')
        .upsert({ wishlist_id: wishlistId, product_id: productId, variant_id: variantId }, { onConflict: 'wishlist_id,product_id' })
        .select()
        .single()
    );
  },

  async removeAuthWishlistItem(wishlistId, productId) {
    const client = requireClient();
    unwrap(await client.from('wishlist_items').delete().eq('wishlist_id', wishlistId).eq('product_id', productId));
  },
};
