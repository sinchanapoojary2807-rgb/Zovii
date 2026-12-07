import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useWishlist } from '../../app/providers/WishlistProvider';
import { useCart } from '../../app/providers/CartProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/feedback/States';

export function WishlistPage() {
  usePageMetadata({ title: 'Wishlist' });
  const { items, toggleWishlist } = useWishlist();
  const { addItem } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleMoveToCart = async (item) => {
    if (!item.variant_id) {
      navigate(`/product/${item.slug}`);
      return;
    }
    try {
      await addItem({
        product: { id: item.product_id, name: item.name, slug: item.slug, brands: { name: item.brandName }, primaryImageUrl: item.imageUrl },
        variant: { id: item.variant_id, title: item.variantTitle || 'Default', selling_price: item.unitPrice, mrp: item.mrp },
        quantity: 1,
      });
      await toggleWishlist({ id: item.product_id });
      addToast({ type: 'success', title: 'Moved to bag', message: item.name });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not move to bag', message: err.message });
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10 py-10">
      <h1 className="font-serif text-3xl font-medium text-ink mb-6">My Wishlist ({items.length})</h1>

      {items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is empty"
          description="Save your favourite pieces to revisit or move to your shopping bag anytime."
          actionLabel="Explore Shop"
          onAction={() => navigate('/shop')}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-border bg-surface p-3 flex flex-col space-y-3">
              <Link to={`/product/${item.slug}`} className="aspect-[4/5] overflow-hidden rounded bg-surface-muted flex items-center justify-center">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <Heart className="h-6 w-6 text-ink-muted" />
                )}
              </Link>
              <div className="flex-1 space-y-1">
                {item.brandName && <p className="text-[11px] uppercase tracking-wider text-ink-muted">{item.brandName}</p>}
                <Link to={`/product/${item.slug}`} className="block text-sm font-medium text-ink truncate hover:underline">
                  {item.name}
                </Link>
                <p className="text-sm font-semibold tabular-nums">{formatCurrency(item.unitPrice)}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => handleMoveToCart(item)}>
                  <ShoppingBag className="h-3.5 w-3.5" /> Move to Bag
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Remove ${item.name}`} onClick={() => toggleWishlist({ id: item.product_id })}>
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
