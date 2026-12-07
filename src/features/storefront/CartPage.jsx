import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../../app/providers/CartProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/feedback/States';

export function CartPage() {
  usePageMetadata({ title: 'Shopping Bag' });
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleQty = async (itemId, nextQty) => {
    try {
      await updateQuantity(itemId, nextQty);
    } catch (err) {
      addToast({ type: 'warning', title: 'Stock limit reached', message: err.message });
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-10 py-10">
      <div className="mb-6 flex items-baseline justify-between border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-ink">Shopping Bag</h1>
        {items.length > 0 && (
          <button type="button" onClick={clearCart} className="text-xs text-ink-muted hover:text-danger underline">
            Clear bag
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping bag is empty"
          description="Browse ZOVII collections to add items to your bag."
          actionLabel="Explore Shop"
          onAction={() => navigate('/shop')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 divide-y divide-border rounded-lg border border-border bg-surface px-5">
            {items.map((item) => (
              <div key={item.id} className="flex flex-col sm:flex-row gap-4 py-5">
                <Link to={`/product/${item.slug}`} className="h-28 w-24 shrink-0 overflow-hidden rounded border border-border bg-surface-muted flex items-center justify-center">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <ShoppingBag className="h-6 w-6 text-ink-muted" />
                  )}
                </Link>
                <div className="flex-1 space-y-1">
                  <Link to={`/product/${item.slug}`} className="font-medium text-ink hover:underline">
                    {item.name}
                  </Link>
                  <p className="text-xs text-ink-muted">{item.variantTitle} · SKU {item.sku || '—'}</p>
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(item.unitPrice)}</p>
                  {!item.isAvailable && (
                    <p className="text-xs text-danger font-medium">Currently unavailable or exceeds stock</p>
                  )}
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3">
                  <div className="inline-flex items-center rounded border border-border">
                    <button type="button" onClick={() => handleQty(item.id, item.quantity - 1)} className="px-3 py-1.5 text-sm hover:bg-surface-muted">−</button>
                    <span className="px-3 text-sm tabular-nums">{item.quantity}</span>
                    <button type="button" onClick={() => handleQty(item.id, item.quantity + 1)} className="px-3 py-1.5 text-sm hover:bg-surface-muted">+</button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </span>
                    <button type="button" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`} className="text-ink-muted hover:text-danger">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-lg border border-border bg-surface p-6 space-y-4">
              <h2 className="font-serif text-xl font-medium text-ink">Order Summary</h2>
              <div className="flex justify-between text-sm">
                <span className="text-ink-muted">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              <p className="text-xs text-ink-muted">
                Coupons, PIN-code shipping charges, and verified GST are calculated at checkout.
              </p>
              <Button className="w-full" size="lg" onClick={() => navigate('/checkout')}>
                Proceed to Checkout
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
