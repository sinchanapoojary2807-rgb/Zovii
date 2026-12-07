import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import { storefrontService } from '../../services/storefrontService';
import { isSupabaseConfigured } from '../../lib/supabase';
import { usePageMetadata } from '../../utils/seo';
import { getRecentlyViewed } from '../../utils/recentlyViewed';
import { formatCurrency } from '../../utils/formatters';
import { ProductCard } from './components/ProductCard';
import { Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ErrorState } from '../../components/feedback/States';
import {
  DEFAULT_CATEGORY_TILES,
  DEPARTMENT_SPOTLIGHT_TILES,
  LOCAL_CATEGORY_IMAGES,
  applyLocalCategoryImageFallback,
  LOCAL_HERO_SLIDES,
  SHOWCASE_SECTIONS,
  getShowcaseProductsForCategory,
} from './data/showcaseCatalog';

function PreviewProductCard({ item }) {
  const discountPct = item.mrp > item.sellingPrice ? Math.round(((item.mrp - item.sellingPrice) / item.mrp) * 100) : 0;
  return (
    <Link
      to={item.slug ? `/product/${item.slug}` : `/category/${item.categorySlug}`}
      className="group flex flex-col rounded-md border border-border/80 bg-surface p-2.5 sm:p-3 transition-shadow duration-200 hover:shadow-subtle"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded bg-[#FBF9F5]">
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {item.badge && (
          <div className="absolute left-2 top-2">
            <Badge tone="blush">{item.badge}</Badge>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-1 flex-col space-y-1">
        <p className="text-[11px] uppercase tracking-wider text-ink-muted">{item.brand}</p>
        <p className="line-clamp-2 text-sm font-medium text-ink group-hover:text-sage-dark">{item.name}</p>
        <div className="mt-auto pt-1.5 flex flex-wrap items-baseline gap-2 tabular-nums">
          <span className="text-sm sm:text-base font-semibold text-ink">{formatCurrency(item.sellingPrice)}</span>
          {item.mrp > item.sellingPrice && (
            <>
              <span className="text-xs text-ink-muted line-through">{formatCurrency(item.mrp)}</span>
              {discountPct > 0 && <span className="text-[11px] font-medium text-success">{discountPct}% off</span>}
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

function ProductRailSection({ title, subtitle, viewAllTo, products, badgeText }) {
  if (!products || products.length === 0) return null;
  return (
    <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-8 sm:py-11">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink">{title}</h2>
            {badgeText && <Badge tone="sage">{badgeText}</Badge>}
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
        </div>
        {viewAllTo && (
          <Link to={viewAllTo} className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  usePageMetadata({
    title: 'Shop Happy, Live Happy.',
    description: 'ZOVII — India-first Warm Editorial Minimalism multi-brand marketplace for fashion, beauty, electronics, footwear, accessories & home living.',
    canonicalPath: '/',
  });

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [recentlyViewed] = useState(() => getRecentlyViewed());

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    storefrontService
      .getHomepageData()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const dbHeroBanners = (data?.banners || []).filter((b) => b.position === 'hero');
  const heroSlides = dbHeroBanners.length > 0
    ? dbHeroBanners.map((b) => ({
        id: b.id,
        subtitle: b.subtitle,
        title: b.title,
        description: b.description,
        cta_label: b.cta_label,
        cta_url: b.cta_url,
        image: b.desktop_resolved_url || '/images/hero-main.jpg',
        mobileImage: b.mobile_resolved_url || '',
      }))
    : LOCAL_HERO_SLIDES;

  // Respect prefers-reduced-motion & pause-on-hover/focus for hero carousel
  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return undefined;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;
    const timer = setInterval(() => {
      setHeroIdx((i) => (i + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroSlides.length, heroPaused]);

  const activeHero = heroSlides[heroIdx % heroSlides.length] || LOCAL_HERO_SLIDES[0];
  const promoBanners = (data?.banners || []).filter((b) => b.position === 'promo_top' || b.position === 'promo_mid');

  const dbParents = (data?.categories || []).filter((c) => !c.parent_id);
  const categoryTiles = dbParents.length > 0
    ? dbParents.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        image: c.image_resolved_url || LOCAL_CATEGORY_IMAGES[c.slug] || '/images/prod-fashion.jpg',
      }))
    : DEFAULT_CATEGORY_TILES;

  const hasLiveProducts = Boolean(data?.totalActiveLoaded > 0);
  const brands = data?.brands || [];

  const getCategoryRailProducts = (categorySlug) => {
    const live = data?.byCategorySlug?.[categorySlug] || [];
    if (live.length >= 4) return live.slice(0, 4);
    const seenSlugs = new Set(live.map((p) => p.slug));
    const fill = getShowcaseProductsForCategory(categorySlug, seenSlugs, 4 - live.length);
    return [...live, ...fill];
  };

  return (
    <div>
      {/* Flipkart-inspired Hero Carousel with Warm Editorial Minimalism */}
      <section
        className="border-b border-border bg-surface"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <Skeleton className="h-12 w-3/4" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-11 w-40" />
              </div>
              <Skeleton className="lg:col-span-7 h-72 sm:h-96 w-full" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
              <div className="lg:col-span-5 space-y-4 order-2 lg:order-1">
                {activeHero.subtitle && (
                  <p className="text-xs uppercase tracking-[0.2em] text-sage-dark font-semibold">
                    {activeHero.subtitle}
                  </p>
                )}
                <h1 className="font-serif text-3xl sm:text-5xl lg:text-[52px] font-normal leading-[1.08] text-ink">
                  {activeHero.title}
                </h1>
                {activeHero.description && (
                  <p className="text-sm sm:text-base text-ink-muted max-w-md leading-relaxed">
                    {activeHero.description}
                  </p>
                )}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link to={activeHero.cta_url || '/shop'}>
                    <Button size="lg">{activeHero.cta_label || 'Discover the Collection'}</Button>
                  </Link>
                  {heroSlides.length > 1 && (
                    <div className="flex items-center gap-2 ml-1">
                      <button
                        type="button"
                        aria-label="Previous hero slide"
                        onClick={() => setHeroIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length)}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-muted"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next hero slide"
                        onClick={() => setHeroIdx((i) => (i + 1) % heroSlides.length)}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-muted"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <div className="flex items-center gap-1.5 pl-1">
                        {heroSlides.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-label={`Go to slide ${idx + 1}`}
                            onClick={() => setHeroIdx(idx)}
                            className={`h-2 rounded-full transition-all ${
                              idx === heroIdx % heroSlides.length ? 'w-5 bg-ink' : 'w-2 bg-border'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2">
                <div className="aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-md border border-border bg-surface-muted">
                  <picture className="h-full w-full block">
                    {activeHero.mobileImage && (
                      <source media="(max-width: 639px)" srcSet={activeHero.mobileImage} />
                    )}
                    <img
                      src={activeHero.image}
                      alt={activeHero.title}
                      className="h-full w-full object-cover transition-opacity duration-500"
                    />
                  </picture>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 pt-6">
          <ErrorState message={error} />
        </div>
      )}

      {/* Shop by Category Strip (Flipkart-style visual discovery + circular Warm Editorial frames) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-8 sm:py-11">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink">Shop by Category</h2>
          <Link to="/categories" className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 lg:grid-cols-7 sm:overflow-visible">
          {categoryTiles.map((cat) => (
            <Link
              key={cat.id || cat.slug}
              to={`/category/${cat.slug}`}
              className="group flex shrink-0 flex-col items-center text-center w-24 sm:w-auto"
            >
              <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border border-border bg-[#FBF9F5] p-1 transition-transform duration-200 group-hover:scale-[1.04] group-hover:border-sage-dark">
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  onError={(e) => applyLocalCategoryImageFallback(e, cat.slug)}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <span className="mt-2 text-xs sm:text-sm font-medium text-ink group-hover:text-sage-dark">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Shop All Departments Visual Showcase Strip (Every Shopping Item Type) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 pb-8 sm:pb-10">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-medium text-ink">Explore All Departments</h2>
            <p className="text-xs text-ink-muted mt-0.5">Mobiles, dresses, skincare, makeup, kitchen, furniture, jewellery, travel, fitness &amp; more</p>
          </div>
          <Link to="/shop" className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4">
            Shop all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-3 sm:gap-4">
          {DEPARTMENT_SPOTLIGHT_TILES.slice(0, 14).map((dept) => (
            <Link
              key={dept.slug}
              to={`/category/${dept.slug}`}
              className="group rounded-md border border-border/80 bg-surface p-2 transition-all hover:border-sage-dark hover:shadow-subtle"
            >
              <div className="aspect-square w-full overflow-hidden rounded bg-[#FBF9F5]">
                <img
                  src={dept.image}
                  alt={dept.name}
                  loading="lazy"
                  onError={(e) => applyLocalCategoryImageFallback(e, dept.slug)}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="mt-2 text-xs font-medium text-ink truncate group-hover:text-sage-dark">{dept.name}</p>
              <p className="text-[11px] text-ink-muted truncate">{dept.subtitle}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Special Offers & Active Promotions Strip */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {promoBanners.length > 0 ? (
            promoBanners.slice(0, 2).map((b) => (
              <div key={b.id} className="grid grid-cols-1 sm:grid-cols-2 overflow-hidden rounded-md border border-border bg-[#F2E5E1]/55">
                <div className="p-6 flex flex-col justify-center space-y-2">
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-sage-dark font-semibold">
                    <Tag className="h-3 w-3" /> {b.subtitle || 'Special Offer'}
                  </span>
                  <h3 className="font-serif text-2xl font-medium text-ink">{b.title}</h3>
                  {b.description && <p className="text-xs text-ink-muted">{b.description}</p>}
                  <div className="pt-1">
                    <Link to={b.cta_url || '/shop'}><Button size="sm">{b.cta_label || 'Explore'}</Button></Link>
                  </div>
                </div>
                <div className="aspect-[4/3] sm:aspect-auto bg-surface-muted">
                  <img
                    src={b.desktop_resolved_url || '/images/prod-bag.jpg'}
                    alt={b.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            ))
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 overflow-hidden rounded-md border border-border bg-[#F2E5E1]/55">
                <div className="p-6 flex flex-col justify-center space-y-2">
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-sage-dark font-semibold">
                    <Tag className="h-3 w-3" /> Special Offers
                  </span>
                  <h3 className="font-serif text-2xl font-medium text-ink">Wardrobe &amp; Footwear Picks</h3>
                  <p className="text-xs text-ink-muted">Explore curated organic linens, leather sneakers, and structured totes.</p>
                  <div className="pt-1">
                    <Link to="/category/fashion"><Button size="sm">Shop Fashion</Button></Link>
                  </div>
                </div>
                <div className="aspect-[4/3] sm:aspect-auto bg-surface-muted">
                  <img src="/images/prod-shoes.svg" alt="Footwear and fashion picks" loading="lazy" className="h-full w-full object-cover" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 overflow-hidden rounded-md border border-border bg-[#EAE4DC]/70">
                <div className="p-6 flex flex-col justify-center space-y-2">
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-sage-dark font-semibold">
                    <Sparkles className="h-3 w-3" /> Tech &amp; Skincare
                  </span>
                  <h3 className="font-serif text-2xl font-medium text-ink">Audio &amp; Daily Rituals</h3>
                  <p className="text-xs text-ink-muted">Precision acoustic gear and botanical skincare essentials.</p>
                  <div className="pt-1">
                    <Link to="/category/electronics"><Button size="sm">Shop Electronics</Button></Link>
                  </div>
                </div>
                <div className="aspect-[4/3] sm:aspect-auto bg-surface-muted">
                  <img src="/images/prod-electronics.svg" alt="Electronics and audio collection" loading="lazy" className="h-full w-full object-cover" />
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Live Supabase Product Sections */}
      {hasLiveProducts ? (
        <>
          <ProductRailSection
            title="Special Offers"
            subtitle="Active markdowns and limited-time savings"
            viewAllTo="/shop"
            products={data?.specialOffers || []}
          />
          <ProductRailSection
            title="Best Sellers"
            viewAllTo="/shop?flag=bestseller"
            products={data?.bestsellers || []}
          />
          <ProductRailSection
            title="New Arrivals"
            viewAllTo="/shop?flag=new_arrival"
            products={data?.newArrivals || []}
          />
          <ProductRailSection
            title="Latest Catalogue"
            subtitle="Recently added and updated products across ZOVII"
            viewAllTo="/shop"
            products={data?.latestProducts || []}
          />
          <ProductRailSection
            title="Featured Collection"
            viewAllTo="/shop?flag=featured"
            products={data?.featured || []}
          />

          {/* Live Category Showcases */}
          {[
            { slug: 'fashion', title: 'Fashion & Clothing', subtitle: "Men's linen, women's dresses & kids knitwear" },
            { slug: 'electronics', title: 'Electronics, Mobiles & Audio', subtitle: '5G smartphones, wireless ANC headphones & smartwatches' },
            { slug: 'beauty', title: 'Beauty, Skincare & Makeup', subtitle: 'Botanical skincare serums, lip tints & cheek palettes' },
            { slug: 'home-and-living', title: 'Home, Kitchen & Furniture', subtitle: 'Ceramic decor, stoneware pour-over sets & oak seating' },
            { slug: 'footwear', title: 'Footwear & Sandals', subtitle: 'Handcrafted leather court sneakers & dual-strap sandals' },
            { slug: 'accessories', title: 'Watches, Jewellery & Handbags', subtitle: 'Brushed steel timepieces, 18k gold vermeil & totes' },
            { slug: 'lifestyle', title: 'Travel, Fitness & Stationery', subtitle: 'Waxed canvas weekenders, cork yoga sets & linen journals' },
          ].map((sec) => (
            <ProductRailSection
              key={sec.slug}
              title={sec.title}
              subtitle={sec.subtitle}
              viewAllTo={`/category/${sec.slug}`}
              products={getCategoryRailProducts(sec.slug)}
            />
          ))}
        </>
      ) : (
        /* Curated Studio Showcase when live database has 0 active products yet */
        <div className="divide-y divide-border/70">
          {SHOWCASE_SECTIONS.map((section) => (
            <section key={section.slug} className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-9 sm:py-11">
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink">{section.title}</h2>
                    <Badge tone="neutral">Studio Preview</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">{section.tagline}</p>
                </div>
                <Link
                  to={`/category/${section.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4"
                >
                  Explore {section.title} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {section.items.map((item) => (
                  <PreviewProductCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Featured Brands Strip */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10 border-t border-border">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink">Featured Brands</h2>
          <Link to="/brands" className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4">
            All brands <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {brands.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {brands.slice(0, 6).map((b) => (
              <Link
                key={b.id}
                to={`/brand/${b.slug}`}
                className="flex flex-col items-center justify-center rounded-md border border-border bg-surface p-4 text-center hover:border-ink transition-colors"
              >
                {b.logo_resolved_url && (
                  <img src={b.logo_resolved_url} alt={b.name} className="h-8 object-contain mb-2" />
                )}
                <span className="font-serif text-base font-medium text-ink">{b.name}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {['ZOVII Studio', 'ZOVII Sound', 'ZOVII Botanics', 'ZOVII Footwear', 'ZOVII Horology', 'ZOVII Living'].map((brandName) => (
              <Link
                key={brandName}
                to="/brands"
                className="flex items-center justify-center rounded-md border border-border bg-surface px-4 py-5 text-center hover:border-ink transition-colors"
              >
                <span className="font-serif text-base font-medium text-ink">{brandName}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed (privacy-conscious local history) */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10 border-t border-border">
          <h2 className="font-serif text-2xl font-medium text-ink mb-5">Recently Viewed</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {recentlyViewed.slice(0, 6).map((item) => (
              <Link key={item.id} to={`/product/${item.slug}`} className="group block space-y-1.5">
                <div className="aspect-square overflow-hidden rounded border border-border bg-surface-muted">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform" />
                  )}
                </div>
                <p className="text-xs font-medium text-ink truncate">{item.name}</p>
                <p className="text-xs text-ink-muted tabular-nums">{formatCurrency(item.price)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Service Assurances Strip */}
      <section className="border-t border-border bg-surface-muted/40">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center sm:text-left">
          {[
            { icon: Truck, title: 'India-Wide Serviceability', desc: 'Check live PIN-code delivery options at checkout' },
            { icon: ShieldCheck, title: 'Verified Catalogue', desc: 'Authentic multi-brand listings & transparent pricing' },
            { icon: Sparkles, title: 'Editorial Curation', desc: 'Fashion, beauty, electronics, footwear & home' },
            { icon: RefreshCw, title: 'Clear Order Tracking', desc: 'Step-by-step order & shipment status updates' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink">
                  <Icon className="h-4 w-4" strokeWidth={1.6} />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-ink">{item.title}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
