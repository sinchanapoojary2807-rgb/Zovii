import { resolveStorefrontImageUrl, requireClient, unwrap } from './baseService';
import { getShowcaseProductBySlug, SHOWCASE_PRODUCTS } from '../features/storefront/data/showcaseCatalog';

function getActiveVariantPrice(variant) {
  const selling = Number(variant.selling_price || 0);
  const sale = variant.sale_price !== null && variant.sale_price !== undefined ? Number(variant.sale_price) : null;
  const now = Date.now();
  const validFrom = variant.price_valid_from ? new Date(variant.price_valid_from).getTime() : null;
  const validUntil = variant.price_valid_until ? new Date(variant.price_valid_until).getTime() : null;
  const saleActive =
    sale !== null &&
    (validFrom === null || validFrom <= now) &&
    (validUntil === null || validUntil >= now);

  const effective = saleActive ? Math.min(selling, sale) : selling;
  const mrp = Number(variant.mrp || effective);
  const discountAmount = Math.max(0, mrp - effective);
  const discountPercent = mrp > 0 ? Math.round((discountAmount / mrp) * 100) : 0;

  return { effectivePrice: effective, mrp, discountAmount, discountPercent, isOnSale: effective < mrp };
}

export function hydrateProductCard(product, variantsMap, ratingMap, popularityMap = new Map()) {
  const variants = variantsMap.get(product.id) || [];
  const defaultVariant = variants.find((v) => v.is_default) || variants[0] || null;
  const pricing = defaultVariant ? getActiveVariantPrice(defaultVariant) : { effectivePrice: 0, mrp: 0, discountAmount: 0, discountPercent: 0, isOnSale: false };

  const sortedImages = [...(product.product_images || [])].sort(
    (a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const primaryImg = sortedImages[0] || null;
  const secondaryImg = sortedImages[1] || null;
  const rating = ratingMap.get(product.id) || null;
  const totalAvailable = variants.reduce((sum, v) => sum + Number(v.available_qty || 0), 0);

  return {
    ...product,
    variants,
    defaultVariant,
    pricing,
    inStock: totalAvailable > 0,
    totalAvailable,
    unitsSold: Number(popularityMap.get(product.id) || 0),
    primaryImageUrl: primaryImg ? resolveStorefrontImageUrl(primaryImg.storage_path, primaryImg.public_url) : '',
    primaryImageAlt: primaryImg?.alt_text || product.name,
    secondaryImageUrl: secondaryImg ? resolveStorefrontImageUrl(secondaryImg.storage_path, secondaryImg.public_url) : '',
    averageRating: rating ? Number(rating.average_rating) : null,
    reviewCount: rating ? Number(rating.review_count) : 0,
  };
}

async function attachVariantsAndRatings(client, products) {
  if (!products?.length) return [];
  const ids = products.map((p) => p.id);

  const [variantsRes, ratingsRes, popRes] = await Promise.all([
    client.from('public_product_variants').select('*').in('product_id', ids),
    client.from('public_product_rating_stats').select('*').in('product_id', ids),
    client.from('public_product_popularity').select('product_id, units_sold').in('product_id', ids),
  ]);

  const variants = variantsRes.error ? [] : (variantsRes.data || []);
  const ratings = ratingsRes.error ? [] : (ratingsRes.data || []);
  const pops = popRes.error ? [] : (popRes.data || []);

  const variantsMap = new Map();
  for (const v of variants) {
    const arr = variantsMap.get(v.product_id) || [];
    arr.push(v);
    variantsMap.set(v.product_id, arr);
  }

  const ratingMap = new Map();
  for (const r of ratings) {
    ratingMap.set(r.product_id, r);
  }

  const popularityMap = new Map();
  for (const row of pops) {
    popularityMap.set(row.product_id, Number(row.units_sold || 0));
  }

  return products.map((p) => hydrateProductCard(p, variantsMap, ratingMap, popularityMap));
}

function isBannerWithinSchedule(b) {
  if (!b?.is_active) return false;
  const now = Date.now();
  if (b.starts_at && new Date(b.starts_at).getTime() > now) return false;
  if (b.ends_at && new Date(b.ends_at).getTime() < now) return false;
  return true;
}

function getVariantOption(variant, ...keys) {
  const opts = variant?.option_values && typeof variant.option_values === 'object' ? variant.option_values : {};
  for (const k of keys) {
    const foundKey = Object.keys(opts).find((ok) => ok.toLowerCase() === k.toLowerCase());
    if (foundKey && opts[foundKey]) return String(opts[foundKey]);
  }
  return '';
}

export const storefrontService = {
  getActiveVariantPrice,

  async getWebsiteSettings() {
    const client = requireClient();
    const res = await client.from('website_settings').select('*').limit(1).maybeSingle();
    if (res.error) return null;
    return res.data;
  },

  async getHomepageData() {
    const client = requireClient();

    const [
      settingsRes,
      bannersRes,
      categoriesRes,
      brandsRes,
      promotionsRes,
      featuredRes,
      bestsellersRes,
      newArrivalsRes,
      latestActiveRes,
    ] = await Promise.all([
      client.from('website_settings').select('*').limit(1).maybeSingle(),
      client.from('banners').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      client.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }).order('name'),
      client.from('brands').select('*').eq('is_active', true).order('name').limit(12),
      client.from('promotions').select('*').eq('is_active', true).order('starts_at', { ascending: false }).limit(4),
      client
        .from('products')
        .select('*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary)')
        .eq('status', 'active')
        .eq('is_featured', true)
        .order('created_at', { ascending: false })
        .limit(8),
      client
        .from('products')
        .select('*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary)')
        .eq('status', 'active')
        .eq('is_bestseller', true)
        .order('created_at', { ascending: false })
        .limit(8),
      client
        .from('products')
        .select('*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary)')
        .eq('status', 'active')
        .eq('is_new_arrival', true)
        .order('created_at', { ascending: false })
        .limit(8),
      client
        .from('products')
        .select('*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary)')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(32),
    ]);

    const banners = unwrap(bannersRes).map((b) => ({
      ...b,
      desktop_resolved_url: resolveStorefrontImageUrl(b.desktop_image_path, b.desktop_image_url),
      mobile_resolved_url: resolveStorefrontImageUrl(b.mobile_image_path, b.mobile_image_url),
    }));

    const categories = unwrap(categoriesRes).map((c) => ({
      ...c,
      image_resolved_url: resolveStorefrontImageUrl(c.image_path, c.image_url),
    }));

    const brands = (brandsRes.error ? [] : (brandsRes.data || [])).map((b) => ({
      ...b,
      logo_resolved_url: resolveStorefrontImageUrl(b.logo_path, b.logo_url),
    }));

    const [featured, bestsellers, newArrivals, allLatest] = await Promise.all([
      attachVariantsAndRatings(client, unwrap(featuredRes)),
      attachVariantsAndRatings(client, unwrap(bestsellersRes)),
      attachVariantsAndRatings(client, unwrap(newArrivalsRes)),
      attachVariantsAndRatings(client, latestActiveRes.error ? [] : (latestActiveRes.data || [])),
    ]);

    const specialOffers = allLatest.filter((p) => p.pricing?.isOnSale).slice(0, 8);

    const byCategorySlug = {};
    for (const prod of allLatest) {
      const slug = prod.category?.slug;
      if (!slug) continue;
      if (!byCategorySlug[slug]) byCategorySlug[slug] = [];
      if (byCategorySlug[slug].length < 4) {
        byCategorySlug[slug].push(prod);
      }
    }

    return {
      settings: settingsRes.error ? null : settingsRes.data,
      banners,
      categories,
      brands,
      promotions: promotionsRes.error ? [] : (promotionsRes.data || []),
      featured,
      bestsellers,
      newArrivals,
      specialOffers,
      latestProducts: allLatest.slice(0, 8),
      byCategorySlug,
      totalActiveLoaded: allLatest.length,
    };
  },

  async listPublicCategories() {
    const client = requireClient();
    const cats = unwrap(
      await client.from('categories').select('*').eq('is_active', true).order('sort_order').order('name')
    );
    return cats.map((c) => ({
      ...c,
      image_resolved_url: resolveStorefrontImageUrl(c.image_path, c.image_url),
    }));
  },

  async listPublicBrands() {
    const client = requireClient();
    const brands = unwrap(await client.from('brands').select('*').eq('is_active', true).order('name'));
    return brands.map((b) => ({
      ...b,
      logo_resolved_url: resolveStorefrontImageUrl(b.logo_path, b.logo_url),
    }));
  },

  async listCategoryAttributes(categoryId = null) {
    const client = requireClient();
    let q = client.from('attribute_definitions').select('*, attribute_values(*)').order('sort_order');
    if (categoryId) {
      q = q.or(`category_id.eq.${categoryId},category_id.is.null`);
    }
    const res = await q;
    return res.error ? [] : (res.data || []);
  },

  async listActiveBanners(positions = null) {
    const client = requireClient();
    let q = client.from('banners').select('*').eq('is_active', true).order('sort_order', { ascending: true });
    if (Array.isArray(positions) && positions.length > 0) {
      q = q.in('position', positions);
    }
    const res = await q;
    if (res.error) return [];
    return (res.data || [])
      .filter(isBannerWithinSchedule)
      .map((b) => ({
        ...b,
        desktop_resolved_url: resolveStorefrontImageUrl(b.desktop_image_path, b.desktop_image_url),
        mobile_resolved_url: resolveStorefrontImageUrl(b.mobile_image_path, b.mobile_image_url),
      }));
  },

  async listProducts({
    page = 1,
    pageSize = 12,
    categoryId = '',
    subcategoryId = '',
    brandId = '',
    search = '',
    flag = '', // 'featured' | 'new_arrival' | 'bestseller'
    sort = 'newest', // 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'discount_desc' | 'popularity'
    minPrice = '',
    maxPrice = '',
    inStockOnly = false,
    excludeOutOfStock = false,
    onSaleOnly = false,
    minDiscount = '',
    minRating = '',
    colorFilter = '',
    sizeFilter = '',
    materialFilter = '',
    attributeFilters = {},
  } = {}) {
    const client = requireClient();

    // Check total active catalogue size so ShopPage can separate empty store vs zero filter matches
    let countQuery = client.from('products').select('id', { count: 'exact', head: true }).eq('status', 'active');

    let query = client
      .from('products')
      .select(
        '*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), subcategory:categories!products_subcategory_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary, variant_id), product_attribute_values(attribute_id, custom_value)'
      )
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(240);

    if (categoryId) query = query.eq('category_id', categoryId);
    if (subcategoryId) query = query.eq('subcategory_id', subcategoryId);
    if (brandId) query = query.eq('brand_id', brandId);
    if (flag === 'featured') query = query.eq('is_featured', true);
    if (flag === 'new_arrival') query = query.eq('is_new_arrival', true);
    if (flag === 'bestseller') query = query.eq('is_bestseller', true);

    const [countRes, prodRes] = await Promise.all([countQuery, query]);
    const rawProducts = unwrap(prodRes);
    const allHydrated = await attachVariantsAndRatings(client, rawProducts);

    // Derive genuine available facets before narrow attribute/price slicing
    const colorSet = new Set();
    const sizeSet = new Set();
    const materialSet = new Set();
    const brandMap = new Map();
    let priceMin = Infinity;
    let priceMax = 0;

    for (const p of allHydrated) {
      if (p.brands?.id && !brandMap.has(p.brands.id)) {
        brandMap.set(p.brands.id, p.brands);
      }
      if (p.pricing?.effectivePrice > 0) {
        priceMin = Math.min(priceMin, p.pricing.effectivePrice);
        priceMax = Math.max(priceMax, p.pricing.effectivePrice);
      }
      for (const v of p.variants || []) {
        const col = getVariantOption(v, 'color', 'colour');
        const sz = getVariantOption(v, 'size');
        const mat = getVariantOption(v, 'material', 'fabric');
        if (col) colorSet.add(col);
        if (sz) sizeSet.add(sz);
        if (mat) materialSet.add(mat);
      }
    }

    let filtered = allHydrated;

    // Keyword search across name, description, brand name, SKU prefix, and variant SKUs
    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter((p) => {
        const haystack = [
          p.name,
          p.short_description,
          p.description,
          p.sku_prefix,
          p.brands?.name,
          ...(p.variants || []).map((v) => v.sku),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(term);
      });
    }

    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      filtered = filtered.filter((p) => p.pricing.effectivePrice >= Number(minPrice));
    }
    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      filtered = filtered.filter((p) => p.pricing.effectivePrice <= Number(maxPrice));
    }
    if (inStockOnly || excludeOutOfStock) {
      filtered = filtered.filter((p) => p.inStock);
    }
    if (onSaleOnly) {
      filtered = filtered.filter((p) => p.pricing.isOnSale);
    }
    if (minDiscount !== '' && !Number.isNaN(Number(minDiscount))) {
      filtered = filtered.filter((p) => (p.pricing.discountPercent || 0) >= Number(minDiscount));
    }
    if (minRating !== '' && !Number.isNaN(Number(minRating))) {
      filtered = filtered.filter((p) => (p.averageRating || 0) >= Number(minRating) && p.reviewCount > 0);
    }
    if (colorFilter) {
      filtered = filtered.filter((p) =>
        (p.variants || []).some((v) => getVariantOption(v, 'color', 'colour').toLowerCase() === colorFilter.toLowerCase())
      );
    }
    if (sizeFilter) {
      filtered = filtered.filter((p) =>
        (p.variants || []).some((v) => getVariantOption(v, 'size').toLowerCase() === sizeFilter.toLowerCase())
      );
    }
    if (materialFilter) {
      filtered = filtered.filter((p) =>
        (p.variants || []).some((v) => getVariantOption(v, 'material', 'fabric').toLowerCase() === materialFilter.toLowerCase()) ||
        (p.product_attribute_values || []).some((pav) => String(pav.custom_value || '').toLowerCase().includes(materialFilter.toLowerCase()))
      );
    }

    const activeAttrEntries = Object.entries(attributeFilters || {}).filter(([, val]) => Boolean(val));
    if (activeAttrEntries.length > 0) {
      filtered = filtered.filter((p) =>
        activeAttrEntries.every(([attrId, expected]) =>
          (p.product_attribute_values || []).some(
            (pav) => pav.attribute_id === attrId && String(pav.custom_value || '').toLowerCase() === String(expected).toLowerCase()
          )
        )
      );
    }

    if (sort === 'price_asc') {
      filtered.sort((a, b) => a.pricing.effectivePrice - b.pricing.effectivePrice);
    } else if (sort === 'price_desc') {
      filtered.sort((a, b) => b.pricing.effectivePrice - a.pricing.effectivePrice);
    } else if (sort === 'rating') {
      filtered.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0));
    } else if (sort === 'discount_desc') {
      filtered.sort((a, b) => (b.pricing.discountPercent || 0) - (a.pricing.discountPercent || 0));
    } else if (sort === 'popularity') {
      filtered.sort((a, b) => (b.unitsSold || 0) - (a.unitsSold || 0));
    }

    const totalFiltered = filtered.length;
    const from = (page - 1) * pageSize;
    const pagedItems = filtered.slice(from, from + pageSize);

    return {
      items: pagedItems,
      total: totalFiltered,
      totalActiveCatalogCount: countRes.error ? allHydrated.length : Number(countRes.count ?? allHydrated.length),
      page,
      pageSize,
      facets: {
        brands: Array.from(brandMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
        colors: Array.from(colorSet).sort(),
        sizes: Array.from(sizeSet),
        materials: Array.from(materialSet).sort(),
        priceBounds: {
          min: Number.isFinite(priceMin) ? Math.floor(priceMin) : 0,
          max: priceMax > 0 ? Math.ceil(priceMax) : 0,
        },
        supportsPopularity: allHydrated.some((p) => p.unitsSold > 0),
        supportsRatings: allHydrated.some((p) => p.reviewCount > 0),
      },
    };
  },

  async quickSearch(term) {
    if (!term || !term.trim()) return { products: [], brands: [], categories: [] };
    const client = requireClient();
    const q = term.trim();
    const [prodRes, skuVarRes, brandRes, catRes] = await Promise.all([
      client
        .from('products')
        .select('id, name, slug, sku_prefix, brands(name), product_images(storage_path, public_url, is_primary, sort_order)')
        .eq('status', 'active')
        .or(`name.ilike.%${q}%,short_description.ilike.%${q}%,sku_prefix.ilike.%${q}%`)
        .limit(6),
      client
        .from('public_product_variants')
        .select('product_id')
        .ilike('sku', `%${q}%`)
        .limit(4),
      client.from('brands').select('id, name, slug').eq('is_active', true).ilike('name', `%${q}%`).limit(4),
      client.from('categories').select('id, name, slug').eq('is_active', true).ilike('name', `%${q}%`).limit(4),
    ]);

    let combinedRaw = prodRes.error ? [] : (prodRes.data || []);
    const skuProdIds = (skuVarRes.error ? [] : (skuVarRes.data || []))
      .map((r) => r.product_id)
      .filter((id) => !combinedRaw.some((p) => p.id === id));

    if (skuProdIds.length > 0) {
      const extraRes = await client
        .from('products')
        .select('id, name, slug, sku_prefix, brands(name), product_images(storage_path, public_url, is_primary, sort_order)')
        .eq('status', 'active')
        .in('id', skuProdIds)
        .limit(4);
      if (!extraRes.error && extraRes.data?.length) {
        combinedRaw = [...combinedRaw, ...extraRes.data].slice(0, 8);
      }
    }

    let products = await attachVariantsAndRatings(client, combinedRaw);
    if (products.length === 0) {
      const ql = q.toLowerCase();
      products = SHOWCASE_PRODUCTS.filter((p) =>
        `${p.name} ${p.brands?.name} ${p.category?.name} ${p.sku_prefix}`.toLowerCase().includes(ql)
      ).slice(0, 6);
    }
    return {
      products,
      brands: brandRes.error ? [] : (brandRes.data || []),
      categories: catRes.error ? [] : (catRes.data || []),
    };
  },

  async getProductBySlug(slug) {
    const client = requireClient();
    const prod = unwrap(
      await client
        .from('products')
        .select(
          '*, brands(id, name, slug, description), category:categories!products_category_id_fkey(id, name, slug), subcategory:categories!products_subcategory_id_fkey(id, name, slug), product_images(*), product_attribute_values(*, attribute_definitions(name, code, input_type))'
        )
        .eq('slug', slug)
        .eq('status', 'active')
        .maybeSingle()
    );

    if (!prod) {
      return getShowcaseProductBySlug(slug);
    }

    const [variantsRes, ratingsRes, reviewsRes, relatedRes, taxCfgRes, taxRateRes] = await Promise.all([
      client.from('public_product_variants').select('*').eq('product_id', prod.id),
      client.from('public_product_rating_stats').select('*').eq('product_id', prod.id).maybeSingle(),
      client
        .from('reviews')
        .select('id, rating, title, body, is_verified_purchase, created_at, profiles:user_id(full_name)')
        .eq('product_id', prod.id)
        .eq('status', 'approved')
        .order('created_at', { ascending: false }),
      client
        .from('products')
        .select('*, brands(id, name, slug), category:categories!products_category_id_fkey(id, name, slug), product_images(id, storage_path, public_url, alt_text, sort_order, is_primary)')
        .eq('status', 'active')
        .eq('category_id', prod.category_id)
        .neq('id', prod.id)
        .limit(4),
      client.from('tax_configurations').select('prices_include_tax, is_active').eq('is_active', true).limit(1).maybeSingle(),
      prod.tax_category_id
        ? client
            .from('tax_rates')
            .select('hsn_code, rate_percent, cgst_percent, sgst_percent, igst_percent, is_verified_by_tax_advisor')
            .eq('tax_category_id', prod.tax_category_id)
            .eq('is_active', true)
            .eq('is_verified_by_tax_advisor', true)
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    const variants = (variantsRes.error ? [] : (variantsRes.data || [])).map((v) => ({
      ...v,
      pricing: getActiveVariantPrice(v),
    }));

    const images = [...(prod.product_images || [])]
      .sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((img) => ({
        ...img,
        url: resolveStorefrontImageUrl(img.storage_path, img.public_url),
      }));

    const related = await attachVariantsAndRatings(client, relatedRes.error ? [] : (relatedRes.data || []));

    return {
      product: prod,
      variants,
      images,
      ratingStats: ratingsRes.error || !ratingsRes.data ? { average_rating: null, review_count: 0 } : ratingsRes.data,
      reviews: reviewsRes.error ? [] : (reviewsRes.data || []),
      relatedProducts: related,
      taxInfo: {
        config: taxCfgRes.error ? null : taxCfgRes.data,
        rate: taxRateRes.error ? null : taxRateRes.data,
      },
    };
  },

  async subscribeNewsletter(email) {
    const client = requireClient();
    const clean = String(email || '').trim().toLowerCase();
    if (!/^[^@]+@[^@]+\.[^@]+$/.test(clean)) {
      throw new Error('Please enter a valid email address.');
    }
    const { error } = await client.from('newsletter_subscribers').insert({ email: clean });
    if (error && !error.message?.toLowerCase().includes('duplicate')) {
      throw new Error('Unable to subscribe right now. Please try again.');
    }
    return { email: clean };
  },
};
