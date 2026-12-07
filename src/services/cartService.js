import { resolveStorefrontImageUrl, requireClient, unwrap } from './baseService';
import { storefrontService } from './storefrontService';

const GUEST_CART_KEY = 'zovi_guest_cart';

export function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function clearGuestCart() {
  try {
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // ignore
  }
}

export const cartService = {
  async mergeGuestCartAfterLogin() {
    const guestItems = readGuestCart();
    if (!guestItems.length) return;
    const client = requireClient();
    const payload = guestItems.map((item) => ({
      variant_id: item.variant_id,
      quantity: item.quantity,
    }));
    const { error } = await client.rpc('merge_guest_cart', { p_items: payload });
    if (!error) {
      clearGuestCart();
    }
  },

  async fetchAuthenticatedCart(userId) {
    const client = requireClient();
    let { data: cart, error } = await client.from('carts').select('id').eq('user_id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!cart) {
      cart = unwrap(await client.from('carts').insert({ user_id: userId }).select('id').single());
    }

    const rows = unwrap(
      await client
        .from('cart_items')
        .select(
          'id, quantity, product_id, variant_id, products(id, name, slug, status, brands(name), product_images(storage_path, public_url, is_primary, sort_order))'
        )
        .eq('cart_id', cart.id)
        .order('created_at', { ascending: true })
    );

    if (!rows.length) return { cartId: cart.id, items: [] };

    const variantIds = rows.map((r) => r.variant_id);
    const variantsRes = await client.from('public_product_variants').select('*').in('id', variantIds);
    const variantMap = new Map((variantsRes.data || []).map((v) => [v.id, v]));

    const items = rows.map((r) => {
      const variant = variantMap.get(r.variant_id) || null;
      const pricing = variant ? storefrontService.getActiveVariantPrice(variant) : { effectivePrice: 0, mrp: 0 };
      const imgs = [...(r.products?.product_images || [])].sort(
        (a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0)
      );
      const imageUrl = imgs[0] ? resolveStorefrontImageUrl(imgs[0].storage_path, imgs[0].public_url) : '';

      return {
        id: r.id,
        product_id: r.product_id,
        variant_id: r.variant_id,
        quantity: r.quantity,
        name: r.products?.name || 'Product',
        slug: r.products?.slug || '',
        brandName: r.products?.brands?.name || '',
        variantTitle: variant?.title || 'Standard',
        sku: variant?.sku || '',
        unitPrice: pricing.effectivePrice,
        mrp: pricing.mrp,
        availableQty: variant ? Number(variant.available_qty || 0) : 0,
        isAvailable: Boolean(variant && r.products?.status === 'active' && variant.available_qty >= r.quantity),
        imageUrl,
      };
    });

    return { cartId: cart.id, items };
  },

  async addAuthItem(cartId, { product_id, variant_id, quantity = 1 }) {
    const client = requireClient();
    const { data: existing } = await client
      .from('cart_items')
      .select('id, quantity')
      .eq('cart_id', cartId)
      .eq('variant_id', variant_id)
      .maybeSingle();

    if (existing) {
      const nextQty = Math.min(99, existing.quantity + quantity);
      return unwrap(
        await client.from('cart_items').update({ quantity: nextQty }).eq('id', existing.id).select().single()
      );
    }
    return unwrap(
      await client.from('cart_items').insert({ cart_id: cartId, product_id, variant_id, quantity }).select().single()
    );
  },

  async updateAuthQuantity(itemId, quantity) {
    const client = requireClient();
    return unwrap(
      await client.from('cart_items').update({ quantity: Math.max(1, Math.min(99, quantity)) }).eq('id', itemId).select().single()
    );
  },

  async removeAuthItem(itemId) {
    const client = requireClient();
    unwrap(await client.from('cart_items').delete().eq('id', itemId));
  },

  async clearAuthCart(cartId) {
    const client = requireClient();
    unwrap(await client.from('cart_items').delete().eq('cart_id', cartId));
  },
};
