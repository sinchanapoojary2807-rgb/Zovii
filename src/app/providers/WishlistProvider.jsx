import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  readGuestWishlist,
  wishlistService,
  writeGuestWishlist,
} from '../../services/wishlistService';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [wishlistId, setWishlistId] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setWishlistId(null);
      setItems(readGuestWishlist());
      return;
    }
    setLoading(true);
    try {
      await wishlistService.mergeGuestWishlistAfterLogin(user.id);
      const res = await wishlistService.fetchAuthenticatedWishlist(user.id);
      setWishlistId(res.wishlistId);
      setItems(res.items);
    } catch {
      setItems(readGuestWishlist());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const wishlistIds = useMemo(() => new Set(items.map((i) => i.product_id)), [items]);

  const isWishlisted = useCallback((productId) => wishlistIds.has(productId), [wishlistIds]);

  const toggleWishlist = async (product, variantId = null) => {
    if (!product?.id) return false;
    const exists = wishlistIds.has(product.id);

    const isLocalPreview =
      product.isShowcaseOnly ||
      String(product.id || '').startsWith('studio-') ||
      String(product.id || '').startsWith('preview-');

    if (user && wishlistId && !isLocalPreview) {
      if (exists) {
        await wishlistService.removeAuthWishlistItem(wishlistId, product.id);
      } else {
        await wishlistService.addAuthWishlistItem(wishlistId, product.id, variantId || product.defaultVariant?.id || null);
      }
      await loadWishlist();
      return !exists;
    }

    const current = readGuestWishlist();
    const next = exists
      ? current.filter((i) => i.product_id !== product.id)
      : [
          {
            id: `guest-wl-${product.id}`,
            product_id: product.id,
            variant_id: variantId || product.defaultVariant?.id || null,
            name: product.name,
            slug: product.slug,
            brandName: product.brands?.name || product.brandName || '',
            variantTitle: product.defaultVariant?.title || '',
            unitPrice: product.pricing?.effectivePrice ?? 0,
            mrp: product.pricing?.mrp ?? 0,
            inStock: product.inStock ?? true,
            imageUrl: product.primaryImageUrl || '',
          },
          ...current,
        ];
    writeGuestWishlist(next);
    setItems(next);
    return !exists;
  };

  return (
    <WishlistContext.Provider
      value={{
        items,
        wishlistIds,
        isWishlisted,
        toggleWishlist,
        loading,
        refreshWishlist: loadWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
