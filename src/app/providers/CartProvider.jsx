import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  cartService,
  clearGuestCart,
  readGuestCart,
  writeGuestCart,
} from '../../services/cartService';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cartId, setCartId] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadCart = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setCartId(null);
      setItems(readGuestCart());
      return;
    }
    setLoading(true);
    try {
      await cartService.mergeGuestCartAfterLogin();
      const res = await cartService.fetchAuthenticatedCart(user.id);
      setCartId(res.cartId);
      setItems(res.items);
    } catch {
      setItems(readGuestCart());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const addItem = async ({ product, variant, quantity = 1 }) => {
    if (!variant?.id) throw new Error('Please select a product variant.');
    if (variant.available_qty !== undefined && variant.available_qty < quantity) {
      throw new Error('Requested quantity exceeds available stock.');
    }

    const isLocalPreview =
      product.isShowcaseOnly ||
      String(product.id || '').startsWith('studio-') ||
      String(product.id || '').startsWith('preview-') ||
      String(variant.id || '').startsWith('studio-') ||
      String(variant.id || '').startsWith('prev-');

    if (user && cartId && !isLocalPreview) {
      await cartService.addAuthItem(cartId, {
        product_id: product.id,
        variant_id: variant.id,
        quantity,
      });
      await loadCart();
      setDrawerOpen(true);
      return;
    }

    const current = readGuestCart();
    const existingIdx = current.findIndex((i) => i.variant_id === variant.id);
    const unitPrice = variant.pricing?.effectivePrice ?? Number(variant.selling_price || 0);
    const mrp = variant.pricing?.mrp ?? Number(variant.mrp || unitPrice);
    const next = [...current];

    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        quantity: Math.min(99, next[existingIdx].quantity + quantity),
      };
    } else {
      next.push({
        id: `guest-${variant.id}`,
        product_id: product.id,
        variant_id: variant.id,
        quantity,
        name: product.name,
        slug: product.slug,
        brandName: product.brands?.name || '',
        variantTitle: variant.title,
        sku: variant.sku,
        unitPrice,
        mrp,
        availableQty: Number(variant.available_qty ?? 99),
        isAvailable: true,
        imageUrl: product.primaryImageUrl || '',
      });
    }
    writeGuestCart(next);
    setItems(next);
    setDrawerOpen(true);
  };

  const updateQuantity = async (itemId, quantity) => {
    const existing = items.find((i) => i.id === itemId);
    const maxAllowed = existing?.availableQty !== undefined ? Math.max(1, Number(existing.availableQty)) : 99;
    if (Number(quantity) > maxAllowed) {
      throw new Error(`Only ${maxAllowed} unit(s) currently available in stock.`);
    }
    const qty = Math.max(1, Math.min(99, maxAllowed, Number(quantity) || 1));
    if (user && cartId) {
      await cartService.updateAuthQuantity(itemId, qty);
      await loadCart();
      return;
    }
    const next = readGuestCart().map((i) => (i.id === itemId ? { ...i, quantity: qty } : i));
    writeGuestCart(next);
    setItems(next);
  };

  const removeItem = async (itemId) => {
    if (user && cartId) {
      await cartService.removeAuthItem(itemId);
      await loadCart();
      return;
    }
    const next = readGuestCart().filter((i) => i.id !== itemId);
    writeGuestCart(next);
    setItems(next);
  };

  const clearCart = async () => {
    if (user && cartId) {
      await cartService.clearAuthCart(cartId);
      await loadCart();
      return;
    }
    clearGuestCart();
    setItems([]);
  };

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        cartId,
        items,
        itemCount,
        subtotal,
        loading,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart: loadCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
