import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, Image as ImageIcon, Maximize2, ShieldCheck, ShoppingBag, Star, X, Zap } from 'lucide-react';
import { storefrontService } from '../../services/storefrontService';
import { customerAccountService } from '../../services/customerAccountService';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../app/providers/CartProvider';
import { useWishlist } from '../../app/providers/WishlistProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { trackRecentlyViewed, getRecentlyViewed } from '../../utils/recentlyViewed';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ProductCard } from './components/ProductCard';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Card';
import { ErrorState } from '../../components/feedback/States';
import { FormField, Input, Select, Textarea } from '../../components/forms/FormControls';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, customerProfile } = useAuth();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToast } = useToast();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [hoverZoom, setHoverZoom] = useState({ active: false, x: 50, y: 50 });
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  // Review state
  const [canReview, setCanReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    storefrontService
      .getProductBySlug(slug)
      .then((res) => {
        setDetail(res);
        if (res?.variants?.length) {
          const def =
            res.variants.find((v) => v.is_default && v.available_qty > 0) ||
            res.variants.find((v) => v.available_qty > 0) ||
            res.variants[0];
          setSelectedVariantId(def.id);
        }
        if (res?.product) {
          const defVar = res.variants?.[0];
          trackRecentlyViewed({
            id: res.product.id,
            slug: res.product.slug,
            name: res.product.name,
            brands: res.product.brands,
            pricing: defVar?.pricing,
            primaryImageUrl: res.images?.[0]?.url || '',
          });
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!customerProfile?.id || !detail?.product?.id) {
      setCanReview(false);
      return;
    }
    customerAccountService
      .checkDeliveredPurchase(customerProfile.id, detail.product.id)
      .then(setCanReview)
      .catch(() => setCanReview(false));
  }, [customerProfile?.id, detail?.product?.id]);

  const selectedVariant = useMemo(
    () => (detail?.variants || []).find((v) => v.id === selectedVariantId) || null,
    [detail, selectedVariantId]
  );

  // Extract structured Colour / Size option axes when variants populate `option_values`
  const optionAxes = useMemo(() => {
    const variants = detail?.variants || [];
    const axesMap = new Map();
    for (const v of variants) {
      const opts = v.option_values && typeof v.option_values === 'object' ? v.option_values : {};
      for (const [key, val] of Object.entries(opts)) {
        if (!val) continue;
        const normKey = key.toLowerCase() === 'colour' ? 'color' : key.toLowerCase();
        if (!axesMap.has(normKey)) axesMap.set(normKey, new Set());
        axesMap.get(normKey).add(String(val));
      }
    }
    return Array.from(axesMap.entries()).map(([key, values]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      values: Array.from(values),
    }));
  }, [detail]);

  const selectOptionValue = (axisKey, val) => {
    const variants = detail?.variants || [];
    const currentOpts = selectedVariant?.option_values || {};
    const matchVal = (v, k) => {
      const opts = v.option_values || {};
      return String(opts[k] ?? opts[k === 'color' ? 'colour' : k] ?? '');
    };
    const exact = variants.find(
      (v) =>
        matchVal(v, axisKey) === val &&
        optionAxes.every((ax) => ax.key === axisKey || matchVal(v, ax.key) === matchVal(selectedVariant || {}, ax.key))
    );
    const fallback = variants.find((v) => matchVal(v, axisKey) === val);
    const next = exact || fallback;
    if (next) setSelectedVariantId(next.id);
    return currentOpts;
  };

  // Switch gallery to variant-specific images if present
  const galleryImages = useMemo(() => {
    const all = detail?.images || [];
    if (!selectedVariantId) return all;
    const variantSpecific = all.filter((img) => img.variant_id === selectedVariantId);
    return variantSpecific.length > 0 ? variantSpecific : all;
  }, [detail, selectedVariantId]);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [selectedVariantId]);

  const product = detail?.product || null;
  const pricing = selectedVariant?.pricing || {
    effectivePrice: 0,
    mrp: 0,
    discountAmount: 0,
    discountPercent: 0,
    isOnSale: false,
  };

  usePageMetadata({
    title: product?.seo_title || product?.name,
    description: product?.seo_description || product?.short_description || '',
    canonicalPath: product ? `/product/${product.slug}` : undefined,
    jsonLd: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.short_description || product.description || '',
          sku: selectedVariant?.sku,
          brand: product.brands?.name ? { '@type': 'Brand', name: product.brands.name } : undefined,
        }
      : undefined,
  });

  const handleAddToCart = async (goToCheckout = false) => {
    if (!selectedVariant) {
      addToast({ type: 'error', title: 'Variant required', message: 'Please select an available option.' });
      return;
    }
    if (goToCheckout) setBuyingNow(true);
    else setAdding(true);
    try {
      await addItem({
        product: { ...product, primaryImageUrl: galleryImages[0]?.url || detail?.images?.[0]?.url || '' },
        variant: selectedVariant,
        quantity,
      });
      if (goToCheckout) {
        navigate('/checkout');
      } else {
        addToast({ type: 'success', title: 'Added to bag', message: `${product.name} (${selectedVariant.title})` });
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Unable to add', message: err.message });
    } finally {
      setAdding(false);
      setBuyingNow(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await customerAccountService.submitReview({
        productId: product.id,
        ...reviewForm,
      });
      addToast({
        type: 'success',
        title: 'Review submitted',
        message: 'Your verified-purchase review is pending moderation.',
      });
      setReviewForm({ rating: 5, title: '', body: '' });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not submit review', message: err.message });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <Skeleton className="aspect-square w-full" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-12">
        <ErrorState message={error} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl text-ink">Product Not Found</h1>
        <p className="text-sm text-ink-muted">This item may have been archived or is no longer available.</p>
        <Link to="/shop"><Button>Back to Shop</Button></Link>
      </div>
    );
  }

  const activeImage = galleryImages[activeImageIdx] || null;
  const wishlisted = isWishlisted(product.id);
  const inStock = selectedVariant && Number(selectedVariant.available_qty || 0) > 0;
  const recentlyViewed = getRecentlyViewed().filter((r) => r.id !== product.id).slice(0, 4);

  // Verified GST calculation preview when advisor-verified active rate exists
  const taxRate = detail.taxInfo?.rate || null;
  const taxConfig = detail.taxInfo?.config || null;
  const taxPct = taxRate ? Number(taxRate.rate_percent || 0) : 0;
  const taxableBase =
    taxRate && taxConfig?.prices_include_tax
      ? pricing.effectivePrice / (1 + taxPct / 100)
      : pricing.effectivePrice;
  const taxAmount = taxRate ? (taxableBase * taxPct) / 100 : 0;

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-14">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <Link to="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        {product.category && (
          <>
            <Link to={`/category/${product.category.slug}`} className="hover:text-ink">{product.category.name}</Link>
            <span>/</span>
          </>
        )}
        <span className="text-ink font-medium">{product.name}</span>
      </nav>

      {/* Main Gallery + Purchase Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery (desktop hover zoom + fullscreen zoom + mobile swipe) */}
        <div className="lg:col-span-7 space-y-3">
          <div
            className="relative aspect-square overflow-hidden rounded-md border border-border bg-[#FBF9F5] flex items-center justify-center touch-pan-y"
            onMouseMove={(e) => {
              if (!activeImage?.url) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setHoverZoom({ active: true, x, y });
            }}
            onMouseLeave={() => setHoverZoom({ active: false, x: 50, y: 50 })}
            onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              if (touchStartX === null || galleryImages.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX;
              const diff = touchStartX - endX;
              if (Math.abs(diff) > 40) {
                setActiveImageIdx((idx) =>
                  diff > 0 ? (idx + 1) % galleryImages.length : (idx - 1 + galleryImages.length) % galleryImages.length
                );
              }
              setTouchStartX(null);
            }}
          >
            {activeImage?.url ? (
              <>
                <img
                  src={activeImage.url}
                  alt={activeImage.alt_text || product.name}
                  style={
                    hoverZoom.active
                      ? { transformOrigin: `${hoverZoom.x}% ${hoverZoom.y}%`, transform: 'scale(1.65)' }
                      : undefined
                  }
                  className="h-full w-full object-contain transition-transform duration-150"
                />
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Open full-screen image zoom"
                  className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface/90 text-ink shadow-subtle hover:bg-white"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center text-ink-muted">
                <ImageIcon className="h-10 w-10 opacity-50" />
                <span className="mt-2 text-xs">No product image uploaded</span>
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded border-2 transition-colors ${
                      idx === activeImageIdx ? 'border-ink' : 'border-border hover:border-taupe'
                    }`}
                  >
                    <img src={img.url} alt={img.alt_text || product.name} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Details & Purchase */}
        <div className="lg:col-span-5 space-y-5">
          {product.brands?.name && (
            <Link to={`/brand/${product.brands.slug}`} className="text-xs uppercase tracking-[0.18em] text-sage-dark font-semibold hover:underline">
              {product.brands.name}
            </Link>
          )}
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink leading-tight">{product.name}</h1>

          {detail.ratingStats?.review_count > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded bg-[#E2EDE5] px-2 py-0.5 font-semibold text-success">
                <Star className="h-3.5 w-3.5 fill-current" /> {detail.ratingStats.average_rating}
              </span>
              <span className="text-ink-muted">{detail.ratingStats.review_count} verified review(s)</span>
            </div>
          )}

          {/* Pricing & Verified GST Breakdown */}
          <div className="border-y border-border py-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl sm:text-3xl font-semibold text-ink">{formatCurrency(pricing.effectivePrice)}</span>
              {pricing.isOnSale && pricing.mrp > pricing.effectivePrice && (
                <>
                  <span className="text-sm text-ink-muted line-through">MRP {formatCurrency(pricing.mrp)}</span>
                  <Badge tone="blush">Save {pricing.discountPercent}% ({formatCurrency(pricing.discountAmount)})</Badge>
                </>
              )}
            </div>

            {taxRate ? (
              <div className="rounded border border-border bg-canvas/60 p-3 text-xs space-y-1 tabular-nums">
                <p className="font-medium text-ink">
                  GST Breakdown ({taxConfig?.prices_include_tax ? 'Inclusive' : 'Exclusive'} · HSN {taxRate.hsn_code || '—'})
                </p>
                <div className="flex justify-between text-ink-muted">
                  <span>Taxable Value</span>
                  <span>{formatCurrency(taxableBase)}</span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>
                    GST ({taxPct}%: CGST {taxRate.cgst_percent}% + SGST {taxRate.sgst_percent}% / IGST {taxRate.igst_percent}%)
                  </span>
                  <span>{formatCurrency(taxAmount)}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                Tax breakdown pending GST advisor verification in Admin → GST &amp; Invoices.
              </p>
            )}
          </div>

          {product.short_description && (
            <p className="text-sm text-ink-muted leading-relaxed">{product.short_description}</p>
          )}

          {/* Multi-axis Colour / Size Selectors when option_values are populated, otherwise variant title selector */}
          {optionAxes.length > 0 ? (
            <div className="space-y-4">
              {optionAxes.map((axis) => {
                const currentOpts = selectedVariant?.option_values || {};
                const selectedVal = String(currentOpts[axis.key] ?? currentOpts[axis.key === 'color' ? 'colour' : axis.key] ?? '');
                return (
                  <div key={axis.key} className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-ink">
                        {axis.label}: <span className="font-normal text-ink-muted">{selectedVal || 'Select'}</span>
                      </span>
                      {axis.key === optionAxes[0].key && selectedVariant && (
                        <span className="font-mono text-ink-muted">SKU: {selectedVariant.sku}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {axis.values.map((val) => {
                        const active = selectedVal === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => selectOptionValue(axis.key, val)}
                            className={`min-h-[40px] rounded-[6px] border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? 'border-ink bg-ink text-white'
                                : 'border-border bg-surface text-ink hover:border-ink'
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            detail.variants.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-ink">Select Option</span>
                  {selectedVariant && <span className="font-mono text-ink-muted">SKU: {selectedVariant.sku}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {detail.variants.map((v) => {
                    const unavailable = Number(v.available_qty || 0) <= 0;
                    const active = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={unavailable}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`min-h-[42px] rounded-[6px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'border-ink bg-ink text-white'
                            : unavailable
                            ? 'border-border bg-surface-muted text-ink-muted opacity-50 line-through cursor-not-allowed'
                            : 'border-border bg-surface text-ink hover:border-ink'
                        }`}
                      >
                        {v.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {/* Stock Status */}
          <div className="text-xs">
            {inStock ? (
              <span className="text-success font-medium">
                In Stock ({selectedVariant.available_qty} available)
              </span>
            ) : (
              <span className="text-danger font-medium">Currently Out of Stock</span>
            )}
          </div>

          {/* Quantity + Add to Cart + Buy Now + Wishlist */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-[6px] border border-border bg-surface">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="min-h-[46px] px-3.5 text-sm hover:bg-surface-muted"
                >
                  −
                </button>
                <span className="px-4 text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(selectedVariant?.available_qty || 99, q + 1))}
                  className="min-h-[46px] px-3.5 text-sm hover:bg-surface-muted"
                >
                  +
                </button>
              </div>

              <Button
                size="lg"
                className="flex-1 min-w-[160px]"
                disabled={!inStock || buyingNow}
                loading={adding}
                onClick={() => handleAddToCart(false)}
              >
                <ShoppingBag className="h-4 w-4" />
                {inStock ? 'Add to Cart' : 'Out of Stock'}
              </Button>

              <Button
                size="lg"
                variant="secondary"
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                onClick={() =>
                  toggleWishlist({
                    ...product,
                    defaultVariant: selectedVariant,
                    pricing,
                    inStock,
                    primaryImageUrl: galleryImages[0]?.url || '',
                  })
                }
              >
                <Heart className={`h-4 w-4 ${wishlisted ? 'fill-danger text-danger' : ''}`} />
              </Button>
            </div>

            {inStock && (
              <Button
                size="lg"
                variant="sage"
                className="w-full"
                disabled={adding}
                loading={buyingNow}
                onClick={() => handleAddToCart(true)}
              >
                <Zap className="h-4 w-4" />
                Buy Now (Proceed to Checkout)
              </Button>
            )}
          </div>

          {/* Description & Specifications */}
          {(product.description || product.product_attribute_values?.length > 0) && (
            <div className="border-t border-border pt-5 space-y-4">
              {product.description && (
                <div>
                  <h2 className="font-serif text-lg font-medium text-ink mb-1">Product Details</h2>
                  <p className="text-sm text-ink-muted whitespace-pre-line leading-relaxed">{product.description}</p>
                </div>
              )}
              {(product.warranty_info || product.country_of_origin || product.return_eligible !== undefined) && (
                <dl className="divide-y divide-border rounded-md border border-border bg-surface text-xs">
                  {product.warranty_info && (
                    <div className="flex justify-between px-3.5 py-2.5">
                      <dt className="text-ink-muted">Warranty</dt>
                      <dd className="font-medium text-ink">{product.warranty_info}</dd>
                    </div>
                  )}
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className="text-ink-muted">Returns</dt>
                    <dd className="font-medium text-ink">{product.return_eligible === false ? 'Non-returnable personal care' : 'Eligible per return policy'}</dd>
                  </div>
                  {product.country_of_origin && (
                    <div className="flex justify-between px-3.5 py-2.5">
                      <dt className="text-ink-muted">Country of Origin</dt>
                      <dd className="font-medium text-ink">{product.country_of_origin}</dd>
                    </div>
                  )}
                </dl>
              )}
              {product.product_attribute_values?.length > 0 && (
                <div>
                  <h2 className="font-serif text-lg font-medium text-ink mb-2">Specifications</h2>
                  <dl className="divide-y divide-border rounded-md border border-border bg-surface text-xs">
                    {product.product_attribute_values
                      .filter((pav) => pav.custom_value)
                      .map((pav) => (
                        <div key={pav.id} className="flex justify-between px-3.5 py-2.5">
                          <dt className="text-ink-muted">{pav.attribute_definitions?.name}</dt>
                          <dd className="font-medium text-ink">{pav.custom_value}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Verified Customer Reviews */}
      <section className="border-t border-border pt-10 space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Customer Reviews</h2>
          <p className="text-xs text-ink-muted">Verified reviews from delivered ZOVII orders.</p>
        </div>

        {user && canReview && (
          <form onSubmit={handleReviewSubmit} className="rounded-lg border border-border bg-surface p-5 space-y-3 max-w-xl">
            <p className="text-xs font-semibold text-success flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" /> Verified Buyer — Write a Review
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Rating" id="rev-rating">
                <Select id="rev-rating" value={reviewForm.rating} onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Headline" id="rev-title" required>
                <Input id="rev-title" value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} required />
              </FormField>
            </div>
            <FormField label="Your Review" id="rev-body" required>
              <Textarea id="rev-body" value={reviewForm.body} onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))} required />
            </FormField>
            <Button type="submit" size="sm" loading={submittingReview}>Submit Review</Button>
          </form>
        )}

        {detail.reviews.length === 0 ? (
          <p className="text-sm text-ink-muted">No published reviews yet for this product.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {detail.reviews.map((rev) => (
              <div key={rev.id} className="rounded-lg border border-border bg-surface p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">{rev.profiles?.full_name || 'Customer'}</span>
                  <span className="text-ink-muted">{formatDate(rev.created_at)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="sage">{rev.rating} ★</Badge>
                  {rev.is_verified_purchase && <Badge tone="success">Verified Purchase</Badge>}
                </div>
                {rev.title && <p className="text-sm font-medium text-ink">{rev.title}</p>}
                {rev.body && <p className="text-xs text-ink-muted leading-relaxed">{rev.body}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {detail.relatedProducts?.length > 0 && (
        <section className="border-t border-border pt-10">
          <h2 className="font-serif text-2xl font-medium text-ink mb-6">Related Products</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {detail.relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="border-t border-border pt-10">
          <h2 className="font-serif text-2xl font-medium text-ink mb-5">Recently Viewed</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentlyViewed.map((item) => (
              <Link key={item.id} to={`/product/${item.slug}`} className="group block space-y-1.5">
                <div className="aspect-square overflow-hidden rounded border border-border bg-surface-muted">
                  {item.imageUrl && <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <p className="text-xs font-medium text-ink truncate">{item.name}</p>
                <p className="text-xs text-ink-muted tabular-nums">{formatCurrency(item.price)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Zoom Modal */}
      {zoomOpen && activeImage?.url && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-size product image"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            aria-label="Close zoom viewer"
            onClick={() => setZoomOpen(false)}
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink"
          >
            <X className="h-5 w-5" />
          </button>
          <img src={activeImage.url} alt={activeImage.alt_text || product.name} className="max-h-[90vh] max-w-[90vw] object-contain rounded" />
        </div>
      )}
    </div>
  );
}
