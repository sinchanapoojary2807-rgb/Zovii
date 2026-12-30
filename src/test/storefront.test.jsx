import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: false,
  STORAGE_BUCKET: 'zovi-assets',
  supabase: null,
  normalizeSupabaseError: (err) => ({ message: err?.message || 'Error', isSchemaMissing: false }),
}));

import { ToastProvider } from '../app/providers/ToastProvider';
import { AuthProvider } from '../app/providers/AuthProvider';
import { CartProvider } from '../app/providers/CartProvider';
import { WishlistProvider } from '../app/providers/WishlistProvider';
import { ProductCard } from '../features/storefront/components/ProductCard';
import { StorefrontLayout } from '../features/storefront/components/StorefrontLayout';
import { HomePage } from '../features/storefront/HomePage';
import { ShopPage } from '../features/storefront/ShopPage';
import { CategoriesDirectoryPage } from '../features/storefront/CategoriesDirectoryPage';
import { ProductDetailPage } from '../features/storefront/ProductDetailPage';
import { CartPage } from '../features/storefront/CartPage';
import { getTrackingStageIndex } from '../features/account/AccountPortalPages';
import { validateIndianPhone, validateIndianPin } from '../utils/validators';
import { trackRecentlyViewed, getRecentlyViewed, clearRecentlyViewed } from '../utils/recentlyViewed';
import { storefrontService } from '../services/storefrontService';
import {
  DEFAULT_CATEGORY_TILES,
  DEPARTMENT_SPOTLIGHT_TILES,
  LOCAL_CATEGORY_IMAGES,
  LOCAL_HERO_SLIDES,
  SHOWCASE_PRODUCTS,
  SHOWCASE_SECTIONS,
} from '../features/storefront/data/showcaseCatalog';

function renderWithStoreProviders(ui, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>{ui}</WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Indian Address & Recently Viewed Helpers', () => {
  it('validates Indian 6-digit PIN codes and 10-digit mobile numbers', () => {
    expect(validateIndianPin('560001')).toBeNull();
    expect(validateIndianPin('060001')).not.toBeNull();
    expect(validateIndianPin('56001')).not.toBeNull();

    expect(validateIndianPhone('9876543210')).toBeNull();
    expect(validateIndianPhone('+91 9876543210')).toBeNull();
    expect(validateIndianPhone('1234567890')).not.toBeNull();
  });

  it('tracks privacy-conscious recently viewed products without PII', () => {
    clearRecentlyViewed();
    trackRecentlyViewed({
      id: 'p-1',
      slug: 'linen-shirt',
      name: 'Linen Shirt',
      brands: { name: 'Zovi Studio' },
      pricing: { effectivePrice: 1499, mrp: 1999 },
      primaryImageUrl: 'https://cdn.example/shirt.jpg',
    });
    const list = getRecentlyViewed();
    expect(list).toHaveLength(1);
    expect(list[0].slug).toBe('linen-shirt');
    expect(list[0]).not.toHaveProperty('email');
  });
});

describe('Order Tracking Stage Mapping', () => {
  it('maps database order and shipment statuses accurately', () => {
    expect(getTrackingStageIndex('pending', null)).toBe(0);
    expect(getTrackingStageIndex('processing', null)).toBe(1);
    expect(getTrackingStageIndex('packed', null)).toBe(2);
    expect(getTrackingStageIndex('shipped', 'in_transit')).toBe(3);
    expect(getTrackingStageIndex('delivered', 'delivered')).toBe(4);
    expect(getTrackingStageIndex('cancelled', null)).toBe(-1);
  });
});

describe('Storefront ProductCard & Guest Cart', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders product card, supports wishlist toggle and single-variant quick add into cart', async () => {
    const user = userEvent.setup();
    const product = {
      id: 'prod-1',
      name: 'Ivory Cotton Kurta',
      slug: 'ivory-cotton-kurta',
      brands: { name: 'Zovi Ethnic' },
      variants: [{ id: 'var-1', sku: 'ZOV-KUR-M', title: 'M', available_qty: 5, selling_price: 1299, mrp: 1599 }],
      defaultVariant: { id: 'var-1', title: 'M' },
      pricing: { effectivePrice: 1299, mrp: 1599, discountPercent: 19, isOnSale: true },
      inStock: true,
      primaryImageUrl: 'https://cdn.example/kurta.jpg',
      primaryImageAlt: 'Ivory Cotton Kurta',
      secondaryImageUrl: 'https://cdn.example/kurta-2.jpg',
      averageRating: 4.5,
      reviewCount: 3,
    };

    renderWithStoreProviders(
      <Routes>
        <Route
          path="/"
          element={
            <>
              <ProductCard product={product} />
              <CartPage />
            </>
          }
        />
      </Routes>
    );

    expect(screen.getAllByText('Ivory Cotton Kurta').length).toBeGreaterThan(0);
    expect(screen.getByText('19% off')).toBeInTheDocument();
    expect(screen.getByText('(3)')).toBeInTheDocument();

    // Toggle wishlist
    const wlBtn = screen.getByRole('button', { name: /Save Ivory Cotton Kurta to wishlist/i });
    await user.click(wlBtn);
    expect(screen.getByRole('button', { name: /Remove Ivory Cotton Kurta from wishlist/i })).toBeInTheDocument();

    // Quick add to guest cart
    await user.click(screen.getByRole('button', { name: /Quick Add/i }));

    await waitFor(() => {
      expect(screen.getByText(/Proceed to Checkout/i)).toBeInTheDocument();
    });
  });

  it('does not allow quick-add bypass on multi-variant products', () => {
    const multiProduct = {
      id: 'prod-2',
      name: 'Running Sneakers',
      slug: 'running-sneakers',
      variants: [
        { id: 'v1', title: 'UK 8', available_qty: 4 },
        { id: 'v2', title: 'UK 9', available_qty: 2 },
      ],
      pricing: { effectivePrice: 2499, mrp: 2499, discountPercent: 0, isOnSale: false },
      inStock: true,
      primaryImageUrl: '',
      reviewCount: 0,
      averageRating: null,
    };

    renderWithStoreProviders(<ProductCard product={multiProduct} />);
    expect(screen.queryByRole('button', { name: /Quick Add/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Select Options/i })).toBeInTheDocument();
    expect(screen.getByText('No image')).toBeInTheDocument();
  });
});

describe('Local Storefront Product & Hero Image Assets', () => {
  it('ensures every hero, category tile, and studio showcase image exists in public/images', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const pathsToCheck = [
      ...LOCAL_HERO_SLIDES.map((s) => s.image),
      ...DEFAULT_CATEGORY_TILES.map((c) => c.image),
      ...DEPARTMENT_SPOTLIGHT_TILES.map((d) => d.image),
      ...Object.values(LOCAL_CATEGORY_IMAGES),
      ...SHOWCASE_PRODUCTS.map((p) => p.primaryImageUrl),
      ...SHOWCASE_SECTIONS.flatMap((sec) => sec.items.map((item) => item.image)),
    ];

    for (const relPath of pathsToCheck) {
      const fullPath = path.join(publicDir, relPath.replace(/^\//, ''));
      expect(fs.existsSync(fullPath), `Missing image asset: ${relPath}`).toBe(true);
    }
  });
});

describe('StorefrontLayout, HomePage & ProductDetailPage Upgrades', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders inline search bar, quick category links, and mobile bottom navigation', () => {
    renderWithStoreProviders(
      <Routes>
        <Route path="/" element={<StorefrontLayout />}>
          <Route index element={<div>Home Slot</div>} />
        </Route>
      </Routes>
    );

    expect(screen.getAllByPlaceholderText(/Search for products, brands and more/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation', { name: /Quick categories/i })).toBeInTheDocument();
    const bottomNav = screen.getByRole('navigation', { name: /Mobile bottom navigation/i });
    expect(bottomNav).toBeInTheDocument();
    expect(bottomNav).toHaveTextContent('Categories');
    expect(bottomNav).toHaveTextContent('Wishlist');
    expect(bottomNav).toHaveTextContent('Cart');
  });

  it('renders HomePage hero, Shop by Category tiles, Special Offers, showcase sections with product images, and Featured Brands', async () => {
    renderWithStoreProviders(
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Everyday Essentials, Elevated\./i })).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: /Shop by Category/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Explore All Departments/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Wardrobe & Footwear Picks/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Fashion & Apparel/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Electronics, Mobiles & Audio/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Featured Brands/i })).toBeInTheDocument();

    const shoePromoImg = screen.getByAltText('Footwear and fashion picks');
    expect(shoePromoImg).toHaveAttribute('src', '/images/dept-sneakers.jpg');
    const elecPromoImg = screen.getByAltText('Electronics and audio collection');
    expect(elecPromoImg).toHaveAttribute('src', '/images/dept-headphones.jpg');
  });

  it('renders all 14 Explore All Departments cards with unique realistic JPGs, category routes, and Shop all link', async () => {
    const { ExploreDepartmentsSection } = await import('../features/storefront/components/ExploreDepartmentsSection');
    const mockDbCategories = DEPARTMENT_SPOTLIGHT_TILES.slice(0, 14).map((d, i) => ({
      id: `db-cat-${i + 1}`,
      slug: d.slug,
      name: d.name,
      image_resolved_url: '',
    }));

    const { container } = renderWithStoreProviders(
      <Routes>
        <Route path="/" element={<ExploreDepartmentsSection dbCategories={mockDbCategories} />} />
      </Routes>
    );

    expect(screen.getByRole('heading', { name: 'Explore All Departments' })).toBeInTheDocument();
    expect(screen.getByText(/Mobiles, dresses, skincare, makeup, kitchen, furniture, jewellery, travel, fitness & more/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Shop all/i })).toHaveAttribute('href', '/shop');

    const first14 = DEPARTMENT_SPOTLIGHT_TILES.slice(0, 14);
    const seenImgs = new Set();
    const publicDir = path.resolve(process.cwd(), 'public');

    first14.forEach((dept, idx) => {
      const link = container.querySelector(`a[href="/category/${dept.slug}"]`);
      expect(link, `Missing link for ${dept.slug}`).not.toBeNull();
      expect(link).toHaveAttribute('data-category-id', `db-cat-${idx + 1}`);
      expect(link.textContent).toContain(dept.name);
      expect(link.textContent).toContain(dept.subtitle);

      const img = link.querySelector('img');
      expect(img).not.toBeNull();
      const src = img.getAttribute('src');
      expect(src).toMatch(/\.jpg$/i);
      expect(seenImgs.has(src), `Duplicate image ${src} on ${dept.slug}`).toBe(false);
      seenImgs.add(src);

      const fullPath = path.join(publicDir, src.replace(/^\//, ''));
      expect(fs.existsSync(fullPath), `Missing JPEG on disk: ${src}`).toBe(true);
    });
  });

  it('renders ProductDetailPage separated Colour/Size selectors, verified GST breakdown, and Buy Now routing', async () => {
    const user = userEvent.setup();
    vi.spyOn(storefrontService, 'getProductBySlug').mockResolvedValue({
      product: {
        id: 'prod-pdp-1',
        name: 'Organic Linen Overshirt',
        slug: 'organic-linen-overshirt',
        short_description: 'Breathable European flax weave tailored in India.',
        brands: { id: 'b-1', name: 'Zovi Studio', slug: 'zovi-studio' },
        categories: { id: 'c-1', name: 'Fashion', slug: 'fashion' },
        product_attribute_values: [],
      },
      variants: [
        {
          id: 'v-sage-m',
          sku: 'ZOV-LIN-SGE-M',
          title: 'Sage / M',
          option_values: { color: 'Sage', size: 'M' },
          available_qty: 6,
          is_default: true,
          pricing: { effectivePrice: 1899, mrp: 2499, discountPercent: 24, discountAmount: 600, isOnSale: true },
        },
        {
          id: 'v-ivory-l',
          sku: 'ZOV-LIN-IVR-L',
          title: 'Ivory / L',
          option_values: { color: 'Ivory', size: 'L' },
          available_qty: 4,
          is_default: false,
          pricing: { effectivePrice: 1899, mrp: 2499, discountPercent: 24, discountAmount: 600, isOnSale: true },
        },
      ],
      images: [{ id: 'img-1', url: '/images/prod-fashion.jpg', alt_text: 'Organic Linen Overshirt', variant_id: null }],
      reviews: [],
      ratingStats: { average_rating: 4.8, review_count: 12 },
      taxInfo: {
        rate: {
          hsn_code: '6205',
          cgst_percent: 6,
          sgst_percent: 6,
          igst_percent: 12,
          total_tax_percent: 12,
          rate_percent: 12,
        },
        config: { prices_include_tax: true },
      },
      relatedProducts: [],
    });

    renderWithStoreProviders(
      <Routes>
        <Route path="/product/:slug" element={<ProductDetailPage />} />
        <Route path="/checkout" element={<div>Checkout Page Destination</div>} />
      </Routes>,
      ['/product/organic-linen-overshirt']
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Organic Linen Overshirt' })).toBeInTheDocument();
    });

    expect(screen.getByText(/GST Breakdown \(Inclusive · HSN 6205\)/i)).toBeInTheDocument();
    expect(screen.getByText('Taxable Value')).toBeInTheDocument();

    // Switch option via structured Colour / Size buttons
    await user.click(screen.getByRole('button', { name: 'Ivory' }));
    expect(screen.getByText('SKU: ZOV-LIN-IVR-L')).toBeInTheDocument();

    // Buy Now navigates to /checkout
    await user.click(screen.getByRole('button', { name: /Buy Now/i }));
    await waitFor(() => {
      expect(screen.getByText('Checkout Page Destination')).toBeInTheDocument();
    });
  });

  it('renders ShopPage starter studio catalogue and Admin link when Supabase catalogue has 0 published products', async () => {
    vi.spyOn(storefrontService, 'listPublicCategories').mockResolvedValue([]);
    vi.spyOn(storefrontService, 'listPublicBrands').mockResolvedValue([]);
    vi.spyOn(storefrontService, 'listActiveBanners').mockResolvedValue([]);
    vi.spyOn(storefrontService, 'listCategoryAttributes').mockResolvedValue([]);
    vi.spyOn(storefrontService, 'listProducts').mockResolvedValue({
      items: [],
      total: 0,
      totalActiveCatalogCount: 0,
      page: 1,
      pageSize: 12,
      facets: { brands: [], colors: [], sizes: [], materials: [], priceBounds: { min: 0, max: 0 }, supportsPopularity: false, supportsRatings: false },
    });

    renderWithStoreProviders(
      <Routes>
        <Route path="/shop" element={<ShopPage mode="all" />} />
      </Routes>,
      ['/shop']
    );

    await waitFor(() => {
      expect(screen.getByText('Organic Linen Overshirt Set')).toBeInTheDocument();
    });
    expect(screen.getByText(/ZOVII Starter Studio Catalogue/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Manage in Admin/i })).toHaveAttribute('href', '/admin/products');
  });

  it('renders CategoriesDirectoryPage with local editorial fallback images when DB categories have no uploaded image_url or broken storage URLs', async () => {
    vi.spyOn(storefrontService, 'listPublicCategories').mockResolvedValue([
      { id: 'c-1', name: 'Fashion', slug: 'fashion', parent_id: null, image_resolved_url: 'https://example.supabase.co/storage/v1/object/public/zovi-assets/categories/fashion.webp' },
      { id: 'c-2', name: 'Footwear', slug: 'footwear', parent_id: null, image_resolved_url: '' },
    ]);

    renderWithStoreProviders(
      <Routes>
        <Route path="/categories" element={<CategoriesDirectoryPage />} />
      </Routes>,
      ['/categories']
    );

    const fashionImg = await screen.findByAltText('Fashion');
    fireEvent.error(fashionImg);
    await waitFor(() => {
      expect(fashionImg).toHaveAttribute('src', '/images/prod-fashion.jpg');
    });
    expect(screen.getByAltText('Footwear')).toHaveAttribute('src', '/images/dept-sneakers.jpg');
  });

  it('renders ShopPage banners, category strip, live products, facets, and removable filter chips', async () => {
    vi.spyOn(storefrontService, 'listPublicCategories').mockResolvedValue([
      { id: 'cat-1', name: 'Fashion', slug: 'fashion', parent_id: null, image_resolved_url: '/images/prod-fashion.jpg', image_alt_text: 'Fashion' },
    ]);
    vi.spyOn(storefrontService, 'listPublicBrands').mockResolvedValue([
      { id: 'brand-1', name: 'ZOVII Studio', slug: 'zovii-studio' },
    ]);
    vi.spyOn(storefrontService, 'listActiveBanners').mockResolvedValue([
      {
        id: 'ban-1',
        title: 'Monsoon Linen Edit',
        subtitle: 'Limited Offer',
        description: 'Breathable organic weaves',
        cta_label: 'Explore Now',
        cta_url: '/category/fashion',
        desktop_resolved_url: '/images/hero-main.jpg',
        mobile_resolved_url: '',
        alt_text: 'Monsoon Linen Edit',
      },
    ]);
    vi.spyOn(storefrontService, 'listCategoryAttributes').mockResolvedValue([]);
    vi.spyOn(storefrontService, 'listProducts').mockResolvedValue({
      items: [
        {
          id: 'prod-live-1',
          name: 'Sage Organic Kurta',
          slug: 'sage-organic-kurta',
          brands: { name: 'ZOVII Studio' },
          variants: [{ id: 'v-1', sku: 'ZOV-KUR-1', title: 'M', available_qty: 8, selling_price: 1499, mrp: 1999 }],
          pricing: { effectivePrice: 1499, mrp: 1999, discountAmount: 500, discountPercent: 25, isOnSale: true },
          inStock: true,
          primaryImageUrl: '/images/prod-fashion.jpg',
          primaryImageAlt: 'Sage Organic Kurta',
          secondaryImageUrl: '',
          averageRating: 4.7,
          reviewCount: 5,
        },
      ],
      total: 1,
      totalActiveCatalogCount: 1,
      page: 1,
      pageSize: 12,
      facets: {
        brands: [{ id: 'brand-1', name: 'ZOVII Studio', slug: 'zovii-studio' }],
        colors: ['Sage'],
        sizes: ['M'],
        materials: ['Linen'],
        priceBounds: { min: 1499, max: 1999 },
        supportsPopularity: true,
        supportsRatings: true,
      },
    });

    renderWithStoreProviders(
      <Routes>
        <Route path="/shop" element={<ShopPage mode="all" />} />
      </Routes>,
      ['/shop']
    );

    await waitFor(() => {
      expect(screen.getByText('Sage Organic Kurta')).toBeInTheDocument();
    });

    expect(screen.getByText('Monsoon Linen Edit')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–1 of 1 product')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In stock only/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sage' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Highest Discount' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Popularity' })).toBeInTheDocument();
  });
});
