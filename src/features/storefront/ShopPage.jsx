import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PackagePlus, Search, SlidersHorizontal, Star, Tag, X } from 'lucide-react';
import { storefrontService } from '../../services/storefrontService';
import { useDebounce } from '../../hooks/useDebounce';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency } from '../../utils/formatters';
import { LOCAL_CATEGORY_IMAGES, DEFAULT_CATEGORY_TILES, filterShowcaseProducts, applyLocalCategoryImageFallback } from './data/showcaseCatalog';
import { ProductCard } from './components/ProductCard';
import { Pagination } from '../../components/tables/DataTable';
import { EmptyState, ErrorState } from '../../components/feedback/States';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Card';
import { Drawer } from '../../components/feedback/ModalDrawer';
import { Checkbox, Input, Select } from '../../components/forms/FormControls';

export function ShopPage({ mode = 'all' }) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialFlag = searchParams.get('flag') || '';
  const [search, setSearch] = useState(initialQuery);
  const debouncedSearch = useDebounce(search, 300);

  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedBrand, setSelectedBrand] = useState(null);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [subcatFilter, setSubcatFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [minDiscount, setMinDiscount] = useState('');
  const [minRating, setMinRating] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [materialFilter, setMaterialFilter] = useState('');
  const [attributeFilters, setAttributeFilters] = useState({});
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalCatalogCount, setTotalCatalogCount] = useState(0);
  const [showingShowcase, setShowingShowcase] = useState(false);
  const [facets, setFacets] = useState({
    brands: [],
    colors: [],
    sizes: [],
    materials: [],
    priceBounds: { min: 0, max: 0 },
    supportsPopularity: false,
    supportsRatings: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSearch(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      storefrontService.listPublicCategories().catch(() => []),
      storefrontService.listPublicBrands().catch(() => []),
      storefrontService.listActiveBanners(['promo_top', 'promo_mid']).catch(() => []),
    ]).then(([cats, brs, bans]) => {
      setCategories(cats);
      setBrands(brs);
      setBanners(bans);

      if (mode === 'category' && slug) {
        const match = cats.find((c) => c.slug === slug) || null;
        setSelectedCategory(match);
        setCategoryFilter('');
        setSubcatFilter('');
      } else {
        setSelectedCategory(null);
      }

      if (mode === 'brand' && slug) {
        const match = brs.find((b) => b.slug === slug) || null;
        setSelectedBrand(match);
        setBrandFilter('');
      } else {
        setSelectedBrand(null);
      }
    });
  }, [mode, slug]);

  const effectiveParentCatId = useMemo(() => {
    if (selectedCategory) return selectedCategory.parent_id || selectedCategory.id;
    return categoryFilter || null;
  }, [selectedCategory, categoryFilter]);

  useEffect(() => {
    storefrontService
      .listCategoryAttributes(effectiveParentCatId)
      .then(setAttributes)
      .catch(() => setAttributes([]));
  }, [effectiveParentCatId]);

  const loadProducts = useCallback(async () => {
    if (mode === 'category' && slug && categories.length > 0 && !selectedCategory) {
      setProducts([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    if (mode === 'brand' && slug && brands.length > 0 && !selectedBrand) {
      setProducts([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const resolvedCategoryId = selectedCategory
        ? !selectedCategory.parent_id
          ? selectedCategory.id
          : ''
        : categoryFilter;

      const resolvedSubcatId = selectedCategory?.parent_id ? selectedCategory.id : subcatFilter;

      const res = await storefrontService.listProducts({
        page,
        pageSize,
        categoryId: resolvedCategoryId,
        subcategoryId: resolvedSubcatId,
        brandId: selectedBrand ? selectedBrand.id : brandFilter,
        search: debouncedSearch,
        flag: initialFlag,
        sort,
        minPrice,
        maxPrice,
        inStockOnly,
        onSaleOnly,
        minDiscount,
        minRating,
        colorFilter,
        sizeFilter,
        materialFilter,
        attributeFilters,
      });

      setProducts(res.items);
      setTotal(res.total);
      setTotalCatalogCount(res.totalActiveCatalogCount ?? res.total);

      const isUnseededCategoryBrowse =
        mode === 'category' &&
        Boolean(slug) &&
        !debouncedSearch &&
        !minPrice &&
        !maxPrice &&
        !colorFilter &&
        !sizeFilter &&
        !materialFilter &&
        !onSaleOnly;

      if (
        ((res.totalActiveCatalogCount ?? res.total) === 0 || isUnseededCategoryBrowse) &&
        (res.items || []).length === 0
      ) {
        const preview = filterShowcaseProducts({
          categorySlug: selectedCategory?.slug || categories.find((c) => c.id === categoryFilter)?.slug || (mode === 'category' ? slug : ''),
          brandSlug: selectedBrand?.slug || (mode === 'brand' ? slug : ''),
          search: debouncedSearch,
          flag: initialFlag,
          sort,
          minPrice,
          maxPrice,
          inStockOnly,
          onSaleOnly,
          minDiscount,
          minRating,
          colorFilter,
          sizeFilter,
        });
        if (preview.items.length > 0 || (res.totalActiveCatalogCount ?? res.total) === 0) {
          setProducts(preview.items.slice((page - 1) * pageSize, page * pageSize));
          setTotal(preview.total);
          setFacets(preview.facets);
          setShowingShowcase(true);
        } else {
          setShowingShowcase(false);
          if (res.facets) setFacets(res.facets);
        }
      } else {
        setShowingShowcase(false);
        if (res.facets) setFacets(res.facets);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    mode,
    slug,
    categories.length,
    brands.length,
    selectedCategory,
    selectedBrand,
    categoryFilter,
    subcatFilter,
    brandFilter,
    debouncedSearch,
    initialFlag,
    sort,
    minPrice,
    maxPrice,
    inStockOnly,
    onSaleOnly,
    minDiscount,
    minRating,
    colorFilter,
    sizeFilter,
    materialFilter,
    attributeFilters,
    page,
  ]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const pageTitle = useMemo(() => {
    if (mode === 'category' && selectedCategory) return selectedCategory.name;
    if (mode === 'brand' && selectedBrand) return selectedBrand.name;
    if (mode === 'search') return debouncedSearch ? `Search: "${debouncedSearch}"` : 'Search Catalogue';
    if (initialFlag === 'new_arrival') return 'New Arrivals';
    if (initialFlag === 'bestseller') return 'Best Sellers';
    if (initialFlag === 'featured') return 'Featured Collection';
    return 'Shop All Products';
  }, [mode, selectedCategory, selectedBrand, debouncedSearch, initialFlag]);

  usePageMetadata({
    title: selectedCategory?.seo_title || pageTitle,
    description:
      selectedCategory?.seo_description ||
      selectedCategory?.description ||
      selectedBrand?.description ||
      'Browse ZOVII products with category, brand, price, rating, discount, and attribute filters.',
  });

  const parentCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);

  const subcategories = useMemo(() => {
    if (selectedCategory && !selectedCategory.parent_id) {
      return categories.filter((c) => c.parent_id === selectedCategory.id);
    }
    if (categoryFilter) {
      return categories.filter((c) => c.parent_id === categoryFilter);
    }
    return [];
  }, [categories, selectedCategory, categoryFilter]);

  const categoryStripItems = useMemo(() => {
    if (selectedCategory && !selectedCategory.parent_id) return subcategories;
    return parentCategories.length > 0 ? parentCategories : DEFAULT_CATEGORY_TILES;
  }, [selectedCategory, subcategories, parentCategories]);

  const availableBrandList = useMemo(
    () => (facets.brands?.length > 0 ? facets.brands : brands),
    [facets.brands, brands]
  );

  const clearAllFilters = (includeOutOfStock = false) => {
    setCategoryFilter('');
    setSubcatFilter('');
    setBrandFilter('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(!includeOutOfStock);
    setOnSaleOnly(false);
    setMinDiscount('');
    setMinRating('');
    setColorFilter('');
    setSizeFilter('');
    setMaterialFilter('');
    setAttributeFilters({});
    setSearch('');
    setPage(1);
    if (searchParams.has('q')) setSearchParams({});
  };

  // Build individually removable filter chips
  const activeChips = useMemo(() => {
    const chips = [];
    if (debouncedSearch) {
      chips.push({ key: 'search', label: `Search: ${debouncedSearch}`, onRemove: () => { setSearch(''); setPage(1); } });
    }
    if (categoryFilter && !selectedCategory) {
      const cat = categories.find((c) => c.id === categoryFilter);
      chips.push({
        key: 'cat',
        label: `Category: ${cat?.name || 'Selected'}`,
        onRemove: () => { setCategoryFilter(''); setSubcatFilter(''); setPage(1); },
      });
    }
    if (subcatFilter) {
      const sub = categories.find((c) => c.id === subcatFilter);
      chips.push({
        key: 'subcat',
        label: `Subcategory: ${sub?.name || 'Selected'}`,
        onRemove: () => { setSubcatFilter(''); setPage(1); },
      });
    }
    if (brandFilter && !selectedBrand) {
      const br = brands.find((b) => b.id === brandFilter);
      chips.push({
        key: 'brand',
        label: `Brand: ${br?.name || 'Selected'}`,
        onRemove: () => { setBrandFilter(''); setPage(1); },
      });
    }
    if (minPrice !== '' || maxPrice !== '') {
      chips.push({
        key: 'price',
        label: `Price: ${minPrice ? formatCurrency(minPrice) : '₹0'} – ${maxPrice ? formatCurrency(maxPrice) : 'Any'}`,
        onRemove: () => { setMinPrice(''); setMaxPrice(''); setPage(1); },
      });
    }
    if (inStockOnly) {
      chips.push({ key: 'stock', label: 'In stock only', onRemove: () => { setInStockOnly(false); setPage(1); } });
    }
    if (onSaleOnly) {
      chips.push({ key: 'sale', label: 'On sale', onRemove: () => { setOnSaleOnly(false); setPage(1); } });
    }
    if (minDiscount) {
      chips.push({ key: 'disc', label: `${minDiscount}%+ off`, onRemove: () => { setMinDiscount(''); setPage(1); } });
    }
    if (minRating) {
      chips.push({ key: 'rat', label: `${minRating}★ & up`, onRemove: () => { setMinRating(''); setPage(1); } });
    }
    if (colorFilter) {
      chips.push({ key: 'col', label: `Colour: ${colorFilter}`, onRemove: () => { setColorFilter(''); setPage(1); } });
    }
    if (sizeFilter) {
      chips.push({ key: 'sz', label: `Size: ${sizeFilter}`, onRemove: () => { setSizeFilter(''); setPage(1); } });
    }
    if (materialFilter) {
      chips.push({ key: 'mat', label: `Material: ${materialFilter}`, onRemove: () => { setMaterialFilter(''); setPage(1); } });
    }
    Object.entries(attributeFilters).forEach(([attrId, val]) => {
      if (!val) return;
      const attr = attributes.find((a) => a.id === attrId);
      chips.push({
        key: `attr-${attrId}`,
        label: `${attr?.name || 'Spec'}: ${val}`,
        onRemove: () => {
          setAttributeFilters((prev) => {
            const next = { ...prev };
            delete next[attrId];
            return next;
          });
          setPage(1);
        },
      });
    });
    return chips;
  }, [
    debouncedSearch,
    categoryFilter,
    selectedCategory,
    categories,
    subcatFilter,
    brandFilter,
    selectedBrand,
    brands,
    minPrice,
    maxPrice,
    inStockOnly,
    onSaleOnly,
    minDiscount,
    minRating,
    colorFilter,
    sizeFilter,
    materialFilter,
    attributeFilters,
    attributes,
  ]);

  const sliderMax = Math.max(5000, facets.priceBounds?.max || 10000);

  const renderFilters = () => (
    <div className="space-y-5 text-sm">
      {!selectedCategory && parentCategories.length > 0 && (
        <div>
          <label htmlFor="flt-category" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Category
          </label>
          <Select
            id="flt-category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setSubcatFilter('');
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </div>
      )}

      {subcategories.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">Subcategories</p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => { setSubcatFilter(''); setPage(1); }}
              className={`block text-left text-xs py-1 ${!subcatFilter ? 'font-semibold text-ink underline' : 'text-ink-muted hover:text-ink'}`}
            >
              All {selectedCategory?.name || 'Subcategories'}
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => { setSubcatFilter(sub.id); setPage(1); }}
                className={`block text-left text-xs py-1 ${subcatFilter === sub.id ? 'font-semibold text-ink underline' : 'text-ink-muted hover:text-ink'}`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!selectedBrand && availableBrandList.length > 0 && (
        <div>
          <label htmlFor="flt-brand" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Brand
          </label>
          <Select id="flt-brand" value={brandFilter} onChange={(e) => { setBrandFilter(e.target.value); setPage(1); }}>
            <option value="">All Brands</option>
            {availableBrandList.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Price Range (₹)</p>
          {maxPrice && <span className="text-[11px] text-ink-muted tabular-nums">Up to {formatCurrency(maxPrice)}</span>}
        </div>
        <input
          type="range"
          min={0}
          max={sliderMax}
          step={100}
          aria-label="Maximum price slider"
          value={maxPrice === '' ? sliderMax : Number(maxPrice)}
          onChange={(e) => {
            const val = Number(e.target.value);
            setMaxPrice(val >= sliderMax ? '' : String(val));
            setPage(1);
          }}
          className="w-full accent-[#596553] mb-2"
        />
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            aria-label="Min price"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => { setMinPrice(e.target.value); setPage(1); }}
          />
          <Input
            type="number"
            aria-label="Max price"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      <div className="space-y-1.5 border-t border-border pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">Availability &amp; Offers</p>
        <Checkbox id="flt-stock" label="In stock only" checked={inStockOnly} onChange={(e) => { setInStockOnly(e.target.checked); setPage(1); }} />
        <Checkbox id="flt-sale" label="On sale / discounted" checked={onSaleOnly} onChange={(e) => { setOnSaleOnly(e.target.checked); setPage(1); }} />

        <div className="pt-2">
          <label htmlFor="flt-disc" className="block text-xs text-ink-muted mb-1">Minimum Discount</label>
          <Select id="flt-disc" value={minDiscount} onChange={(e) => { setMinDiscount(e.target.value); setPage(1); }}>
            <option value="">Any discount</option>
            <option value="10">10% off or more</option>
            <option value="20">20% off or more</option>
            <option value="30">30% off or more</option>
            <option value="50">50% off or more</option>
          </Select>
        </div>
      </div>

      {facets.supportsRatings && (
        <div className="border-t border-border pt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Customer Ratings</p>
          {[4, 3].map((stars) => {
            const active = String(minRating) === String(stars);
            return (
              <button
                key={stars}
                type="button"
                onClick={() => { setMinRating(active ? '' : String(stars)); setPage(1); }}
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-xs transition-colors ${
                  active ? 'bg-sage-dark text-white font-medium' : 'border border-border bg-canvas/50 text-ink hover:bg-surface-muted'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  {stars} <Star className="h-3 w-3 fill-current" /> &amp; above
                </span>
              </button>
            );
          })}
        </div>
      )}

      {(facets.colors?.length > 0 || facets.sizes?.length > 0 || facets.materials?.length > 0) && (
        <div className="border-t border-border pt-4 space-y-3">
          {facets.colors.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Colour</p>
              <div className="flex flex-wrap gap-1.5">
                {facets.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => { setColorFilter(colorFilter === c ? '' : c); setPage(1); }}
                    className={`rounded-full border px-2.5 py-1 text-xs ${
                      colorFilter === c ? 'border-ink bg-ink text-white' : 'border-border bg-canvas text-ink hover:border-ink'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {facets.sizes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Size</p>
              <div className="flex flex-wrap gap-1.5">
                {facets.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => { setSizeFilter(sizeFilter === s ? '' : s); setPage(1); }}
                    className={`rounded border px-2.5 py-1 text-xs ${
                      sizeFilter === s ? 'border-ink bg-ink text-white' : 'border-border bg-canvas text-ink hover:border-ink'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {facets.materials.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Material</p>
              <div className="flex flex-wrap gap-1.5">
                {facets.materials.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setMaterialFilter(materialFilter === m ? '' : m); setPage(1); }}
                    className={`rounded-full border px-2.5 py-1 text-xs ${
                      materialFilter === m ? 'border-ink bg-ink text-white' : 'border-border bg-canvas text-ink hover:border-ink'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {attributes.length > 0 && (
        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Specifications</p>
          {attributes.slice(0, 6).map((attr) => (
            <div key={attr.id}>
              <label htmlFor={`attr-flt-${attr.id}`} className="block text-xs text-ink-muted mb-1">
                {attr.name}
              </label>
              <Input
                id={`attr-flt-${attr.id}`}
                placeholder={`Filter by ${attr.name}`}
                value={attributeFilters[attr.id] || ''}
                onChange={(e) => {
                  setAttributeFilters((prev) => ({ ...prev, [attr.id]: e.target.value }));
                  setPage(1);
                }}
              />
            </div>
          ))}
        </div>
      )}

      <Button size="sm" variant="secondary" className="w-full" onClick={() => clearAllFilters(false)}>
        Clear All Filters
      </Button>
    </div>
  );

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, page * pageSize);

  return (
    <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-10 py-6 sm:py-9 space-y-6">
      {/* Dynamic Active Scheduled Promotional Banners from Admin Panel */}
      {banners.length > 0 && (
        <section aria-label="Promotional banners" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banners.slice(0, 2).map((b) => (
            <div key={b.id} className="grid grid-cols-1 sm:grid-cols-2 overflow-hidden rounded-md border border-border bg-surface">
              <div className="p-5 flex flex-col justify-center space-y-1.5">
                {b.subtitle && (
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-sage-dark font-semibold">
                    <Tag className="h-3 w-3" /> {b.subtitle}
                  </span>
                )}
                <h2 className="font-serif text-xl sm:text-2xl font-medium text-ink">{b.title}</h2>
                {b.description && <p className="text-xs text-ink-muted line-clamp-2">{b.description}</p>}
                {b.cta_label && (
                  <div className="pt-1">
                    <Link to={b.cta_url || '/shop'}>
                      <Button size="sm">{b.cta_label}</Button>
                    </Link>
                  </div>
                )}
              </div>
              {(b.desktop_resolved_url || b.mobile_resolved_url) && (
                <picture className="aspect-[16/9] sm:aspect-auto block bg-surface-muted">
                  {b.mobile_resolved_url && <source media="(max-width: 639px)" srcSet={b.mobile_resolved_url} />}
                  <img
                    src={b.desktop_resolved_url || b.mobile_resolved_url}
                    alt={b.alt_text || b.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </picture>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Visual Category / Subcategory Strip */}
      {categoryStripItems.length > 0 && (
        <section aria-label="Browse categories" className="border-b border-border pb-5">
          <div className="flex gap-4 overflow-x-auto pb-1">
            {categoryStripItems.map((cat) => {
              const imgSrc = cat.image_resolved_url || LOCAL_CATEGORY_IMAGES[cat.slug] || '';
              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="group flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-surface pr-4 pl-1.5 py-1.5 transition-colors hover:border-sage-dark"
                >
                  <div className="h-9 w-9 overflow-hidden rounded-full bg-surface-muted shrink-0">
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={cat.image_alt_text || cat.name}
                        loading="lazy"
                        onError={(e) => applyLocalCategoryImageFallback(e, cat.slug)}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <span className="text-xs font-medium text-ink group-hover:text-sage-dark whitespace-nowrap">{cat.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Breadcrumbs & Page Heading */}
      <div>
        <nav aria-label="Breadcrumb" className="mb-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Link to="/" className="hover:text-ink">Home</Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-ink">Shop</Link>
          {selectedCategory && (
            <>
              <span>/</span>
              <span className="text-ink font-medium">{selectedCategory.name}</span>
            </>
          )}
          {selectedBrand && (
            <>
              <span>/</span>
              <span className="text-ink font-medium">{selectedBrand.name}</span>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">{pageTitle}</h1>
            <p className="mt-1 text-xs text-ink-muted tabular-nums">
              {loading
                ? 'Loading catalogue...'
                : total > 0
                ? `Showing ${rangeStart}–${rangeEnd} of ${total} product${total === 1 ? '' : 's'}`
                : '0 products shown'}
            </p>
            {(selectedCategory?.description || selectedBrand?.description) && (
              <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
                {selectedCategory?.description || selectedBrand?.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              type="search"
              aria-label="Filter results by keyword or SKU"
              placeholder="Search name, brand, SKU..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-48 sm:w-56"
            />
            <Select aria-label="Sort products" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="w-48">
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              {facets.supportsPopularity && <option value="popularity">Popularity</option>}
              <option value="rating">Best Rated</option>
              <option value="discount_desc">Highest Discount</option>
            </Select>
            <Button variant="secondary" size="md" className="lg:hidden" onClick={() => setMobileFiltersOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" /> Filters{activeChips.length > 0 ? ` (${activeChips.length})` : ''}
            </Button>
          </div>
        </div>
      </div>

      {/* Applied Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs text-ink hover:bg-surface-muted"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3 text-ink-muted" />
            </button>
          ))}
          <button type="button" onClick={() => clearAllFilters(true)} className="text-xs font-medium text-sage-dark underline ml-1">
            Clear all filters
          </button>
        </div>
      )}

      {/* Mobile Filter Drawer */}
      <Drawer
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter Products"
        subtitle={`${total} product${total === 1 ? '' : 's'} matching`}
      >
        {renderFilters()}
      </Drawer>

      {/* Main Content Layout: Desktop Sidebar + 4-col Product Grid */}
      {showingShowcase && products.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-xs">
          <span className="text-ink-muted">
            Showing <strong>ZOVII Starter Studio Catalogue</strong>. Run <code className="text-ink">20261206_04_seed_zovii_catalog.sql</code> or add products in Admin to replace preview items with your live database rows.
          </span>
          <Link to="/admin/products" className="font-semibold text-sage-dark underline underline-offset-4 hover:text-ink shrink-0">
            Manage in Admin →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-lg border border-border bg-surface p-5">
            {renderFilters()}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <Skeleton key={n} className="aspect-[4/5] w-full" />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadProducts} />
          ) : products.length === 0 ? (
            totalCatalogCount === 0 ? (
              <div className="rounded-lg border border-border bg-surface p-8 sm:p-10 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                  <PackagePlus className="h-6 w-6" />
                </div>
                <h2 className="font-serif text-2xl font-medium text-ink">Catalogue Awaiting Published Products</h2>
                <p className="mx-auto max-w-lg text-sm text-ink-muted leading-relaxed">
                  There are currently no active published products in ZOVII&apos;s Supabase catalogue. Store owners can create products, upload imagery, set pricing, and record stock from Admin Product Management to publish them here immediately.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <Link to="/admin/products">
                    <Button>Go to Admin Product Management</Button>
                  </Link>
                  <Link to="/">
                    <Button variant="secondary">Return to Homepage</Button>
                  </Link>
                </div>
              </div>
            ) : debouncedSearch ? (
              <div className="rounded-lg border border-border bg-surface p-8 text-center space-y-4">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                  <Search className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-2xl font-medium text-ink">No results for &ldquo;{debouncedSearch}&rdquo;</h2>
                <p className="text-sm text-ink-muted">Try a broader keyword, clear filters, or explore one of our popular categories:</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {parentCategories.slice(0, 6).map((c) => (
                    <Link key={c.id} to={`/category/${c.slug}`}>
                      <Button size="sm" variant="secondary">{c.name}</Button>
                    </Link>
                  ))}
                </div>
                <div>
                  <Button size="sm" onClick={() => clearAllFilters(true)}>Reset Search &amp; Filters</Button>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No matching products found"
                description={
                  inStockOnly
                    ? 'No in-stock products matched your active filters. Try clearing filters or including out-of-stock products.'
                    : 'No products matched your selected filters.'
                }
                actionLabel={inStockOnly ? 'Include Out-of-Stock Products' : 'Clear All Filters'}
                onAction={() => (inStockOnly ? setInStockOnly(false) : clearAllFilters(true))}
              />
            )
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
