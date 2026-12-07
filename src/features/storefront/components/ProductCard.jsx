import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Image as ImageIcon, ShoppingBag, Star } from 'lucide-react';
import { useWishlist } from '../../../app/providers/WishlistProvider';
import { useCart } from '../../../app/providers/CartProvider';
import { useToast } from '../../../app/providers/ToastProvider';
import { formatCurrency } from '../../../utils/formatters';
import { Badge } from '../../../components/ui/Badge';

export function ProductCard({ product }) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addItem } = useCart();
  const { addToast } = useToast();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [adding, setAdding] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const { effectivePrice, mrp, discountAmount, discountPercent, isOnSale } = product.pricing || {
    effectivePrice: 0,
    mrp: 0,
    discountAmount: 0,
    discountPercent: 0,
    isOnSale: false,
  };

  const singleVariant = product.variants?.length === 1 ? product.variants[0] : null;
  const canQuickAdd = Boolean(singleVariant && singleVariant.available_qty > 0 && product.inStock);

  // Extract distinct colour options from variant option_values if present
  const colorOptions = Array.from(
    new Set(
      (product.variants || [])
        .map((v) => v.option_values?.color || v.option_values?.colour)
        .filter(Boolean)
    )
  ).slice(0, 4);

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const added = await toggleWishlist(product);
    addToast({
      type: 'info',
      title: added ? 'Saved to wishlist' : 'Removed from wishlist',
      message: product.name,
      duration: 2500,
    });
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canQuickAdd) return;
    setAdding(true);
    try {
      await addItem({ product, variant: singleVariant, quantity: 1 });
      addToast({ type: 'success', title: 'Added to bag', message: product.name, duration: 2500 });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not add item', message: err.message });
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex flex-col rounded-md border border-border/80 bg-surface p-2.5 sm:p-3 transition-shadow duration-200 hover:shadow-subtle">
      <div className="relative aspect-square w-full overflow-hidden rounded bg-[#FBF9F5]">
        {product.primaryImageUrl && !imgError && !imgLoaded && (
          <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-surface-muted/70" />
        )}

        <Link to={`/product/${product.slug}`} className="block h-full w-full" aria-label={product.name}>
          {product.primaryImageUrl && !imgError ? (
            <>
              <img
                src={product.primaryImageUrl}
                alt={product.primaryImageAlt || product.name}
                loading="lazy"
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
                className={`h-full w-full object-cover transition-all duration-300 ${
                  product.secondaryImageUrl
                    ? 'group-hover:opacity-0'
                    : 'group-hover:scale-[1.03]'
                }`}
              />
              {product.secondaryImageUrl && (
                <img
                  src={product.secondaryImageUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-ink-muted bg-surface-muted/50">
              <ImageIcon className="h-8 w-8 opacity-50" strokeWidth={1.4} />
              <span className="mt-1.5 text-[11px]">No image</span>
            </div>
          )}
        </Link>

        {/* Top-left badge */}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {!product.inStock && <Badge tone="dark">Out of stock</Badge>}
          {product.inStock && isOnSale && discountPercent > 0 && (
            <Badge tone="blush">{discountPercent}% off</Badge>
          )}
          {product.inStock && !isOnSale && product.is_new_arrival && <Badge tone="sage">New</Badge>}
        </div>

        {/* Wishlist button (44x44 touch target) */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={wishlisted}
          className="absolute right-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-surface/95 text-ink shadow-subtle transition-colors hover:bg-white"
        >
          <Heart
            className={`h-4 w-4 ${wishlisted ? 'fill-danger text-danger' : 'text-ink'}`}
            strokeWidth={1.7}
          />
        </button>

        {/* Quick add for single-variant in-stock items; explicit option prompt for multi-variant items */}
        {canQuickAdd ? (
          <button
            type="button"
            disabled={adding}
            onClick={handleQuickAdd}
            className="absolute bottom-2 left-2 right-2 flex min-h-[38px] items-center justify-center gap-1.5 rounded-[6px] bg-ink/90 px-3 text-xs font-medium text-white backdrop-blur-sm transition-opacity hover:bg-ink md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {adding ? 'Adding...' : 'Quick Add'}
          </button>
        ) : product.inStock && (product.variants?.length || 0) > 1 ? (
          <Link
            to={`/product/${product.slug}`}
            className="absolute bottom-2 left-2 right-2 flex min-h-[38px] items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface/95 px-3 text-xs font-medium text-ink backdrop-blur-sm transition-opacity hover:bg-white md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          >
            Select Options
          </Link>
        ) : null}
      </div>

      <div className="mt-3 flex flex-1 flex-col space-y-1">
        <div className="flex items-center justify-between gap-2">
          {product.brands?.name ? (
            <p className="text-[11px] uppercase tracking-wider text-ink-muted truncate">{product.brands.name}</p>
          ) : (
            <span />
          )}
          {colorOptions.length > 0 && (
            <span className="text-[10px] text-ink-muted shrink-0">
              {colorOptions.length} option{colorOptions.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="line-clamp-2 text-sm font-medium text-ink hover:text-sage-dark transition-colors leading-snug"
        >
          {product.name}
        </Link>

        {product.reviewCount > 0 && product.averageRating !== null && (
          <div className="flex items-center gap-1.5 text-xs text-ink-muted pt-0.5">
            <span className="inline-flex items-center gap-0.5 rounded bg-[#E2EDE5] px-1.5 py-0.5 text-[11px] font-semibold text-success">
              {product.averageRating} <Star className="h-2.5 w-2.5 fill-current" />
            </span>
            <span>({product.reviewCount})</span>
          </div>
        )}

        <div className="mt-auto pt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
          <span className="text-sm sm:text-base font-semibold text-ink">{formatCurrency(effectivePrice)}</span>
          {isOnSale && mrp > effectivePrice && (
            <>
              <span className="text-xs text-ink-muted line-through">{formatCurrency(mrp)}</span>
              {discountAmount > 0 && (
                <span className="text-[11px] font-medium text-success">
                  Save {formatCurrency(discountAmount)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
