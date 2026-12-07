import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Home,
  LayoutGrid,
  Menu,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useCart } from '../../../app/providers/CartProvider';
import { useWishlist } from '../../../app/providers/WishlistProvider';
import { useDebounce } from '../../../hooks/useDebounce';
import { storefrontService } from '../../../services/storefrontService';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { formatCurrency } from '../../../utils/formatters';
import { Button } from '../../../components/ui/Button';
import { Drawer } from '../../../components/feedback/ModalDrawer';
import { useToast } from '../../../app/providers/ToastProvider';

const RECENT_SEARCH_KEY = 'zovi_recent_searches';

const QUICK_CATEGORY_LINKS = [
  { label: 'Fashion', to: '/category/fashion' },
  { label: 'Electronics', to: '/category/electronics' },
  { label: 'Beauty', to: '/category/beauty' },
  { label: 'Home & Living', to: '/category/home-and-living' },
  { label: 'Footwear', to: '/category/footwear' },
  { label: 'Accessories', to: '/category/accessories' },
  { label: 'Lifestyle', to: '/category/lifestyle' },
  { label: 'Brands', to: '/brands' },
];

export function StorefrontLayout() {
  const { user, customerProfile } = useAuth();
  const { items: cartItems, itemCount, subtotal, drawerOpen, openDrawer, closeDrawer, updateQuantity, removeItem } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  // Inline Flipkart-inspired Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const debouncedTerm = useDebounce(searchTerm, 250);
  const [searchResults, setSearchResults] = useState({ products: [], brands: [], categories: [] });
  const [searching, setSearching] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const searchWrapperRef = useRef(null);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    Promise.all([storefrontService.getWebsiteSettings(), storefrontService.listPublicCategories()])
      .then(([ws, cats]) => {
        setSettings(ws);
        setCategories(cats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setCatDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!searchFocused || !debouncedTerm.trim() || !isSupabaseConfigured) {
      setSearchResults({ products: [], brands: [], categories: [] });
      return;
    }
    setSearching(true);
    storefrontService
      .quickSearch(debouncedTerm)
      .then(setSearchResults)
      .catch(() => {})
      .finally(() => setSearching(false));
  }, [debouncedTerm, searchFocused]);

  const storeDisplayName =
    !settings?.store_name || /^zovii?$/i.test(String(settings.store_name).trim())
      ? 'ZOVII'
      : settings.store_name;

  const parentCategories = categories.filter((c) => !c.parent_id);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const clean = searchTerm.trim();
    if (!clean) return;
    const nextRecent = [clean, ...recentSearches.filter((r) => r !== clean)].slice(0, 5);
    setRecentSearches(nextRecent);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(nextRecent));
    } catch {
      // ignore
    }
    setSearchFocused(false);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
  };

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      await storefrontService.subscribeNewsletter(newsletterEmail);
      addToast({ type: 'success', title: 'Subscribed', message: 'Thank you for joining ZOVII updates.' });
      setNewsletterEmail('');
    } catch (err) {
      addToast({ type: 'error', title: 'Subscription failed', message: err.message });
    } finally {
      setSubscribing(false);
    }
  };

  const renderSearchBar = (idSuffix) => (
    <div ref={idSuffix === 'desktop' ? searchWrapperRef : undefined} className="relative w-full">
      <form onSubmit={handleSearchSubmit} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted" />
        <label htmlFor={`header-search-${idSuffix}`} className="sr-only">
          Search for products, brands, and categories
        </label>
        <input
          id={`header-search-${idSuffix}`}
          type="search"
          value={searchTerm}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setSearchFocused(true);
          }}
          placeholder="Search for products, brands and more..."
          className="h-10 sm:h-11 w-full rounded-[6px] border border-border bg-canvas/70 pl-10 pr-20 text-sm text-ink placeholder:text-ink-muted/80 focus:border-ink focus:bg-white focus:outline-none"
        />
        {searchTerm && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearchTerm('')}
            className="absolute right-16 p-1 text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-1.5 rounded bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2E2D29]"
        >
          Search
        </button>
      </form>

      {searchFocused && (searchTerm.trim() || recentSearches.length > 0) && (
        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-lg border border-border bg-surface p-3 shadow-drawer z-50 max-h-80 overflow-y-auto space-y-3">
          {!searchTerm.trim() && recentSearches.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Recent Searches</p>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      navigate(`/search?q=${encodeURIComponent(term)}`);
                    }}
                    className="rounded-full border border-border bg-canvas px-3 py-1 text-xs text-ink hover:bg-surface-muted"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchTerm.trim() && (
            <>
              {searching ? (
                <p className="text-xs text-ink-muted">Searching catalogue...</p>
              ) : searchResults.products.length === 0 && searchResults.categories.length === 0 && searchResults.brands.length === 0 ? (
                <p className="text-xs text-ink-muted">No quick matches for &ldquo;{searchTerm}&rdquo;. Press Search for full results.</p>
              ) : (
                <div className="space-y-2">
                  {searchResults.categories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {searchResults.categories.map((c) => (
                        <Link
                          key={c.id}
                          to={`/category/${c.slug}`}
                          onClick={() => setSearchFocused(false)}
                          className="rounded-full bg-surface-muted px-2.5 py-1 text-xs text-ink hover:bg-border"
                        >
                          {c.name}
                        </Link>
                      ))}
                    </div>
                  )}
                  <div className="divide-y divide-border">
                    {searchResults.products.map((p) => (
                      <Link
                        key={p.id}
                        to={`/product/${p.slug}`}
                        onClick={() => setSearchFocused(false)}
                        className="flex items-center justify-between gap-3 py-2 px-1.5 rounded hover:bg-canvas/70"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.primaryImageUrl && (
                            <img src={p.primaryImageUrl} alt={p.name} className="h-9 w-9 rounded object-cover border border-border" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-ink truncate">{p.name}</p>
                            <p className="text-[11px] text-ink-muted">{p.brands?.name || ''}</p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold tabular-nums">{formatCurrency(p.pricing.effectivePrice)}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink pb-16 md:pb-0">
      {/* Announcement Bar (only when enabled in settings) */}
      {settings?.announcement_active && settings?.announcement_text && (
        <div className="bg-sage-dark text-white text-center px-4 py-2 text-xs tracking-wide">
          {settings.announcement_text}
        </div>
      )}

      {/* Storefront Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 md:h-[72px] max-w-[1320px] items-center justify-between gap-3 sm:gap-5 px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" strokeWidth={1.6} />
            </button>

            <Link to="/" className="flex flex-col leading-none">
              <span className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                {storeDisplayName}
              </span>
              <span className="hidden sm:block text-[10px] tracking-wider text-sage-dark font-medium">
                {settings?.tagline || 'Shop Happy, Live Happy.'}
              </span>
            </Link>
          </div>

          {/* Desktop Inline Search Bar */}
          <div className="hidden md:block flex-1 max-w-xl">
            {renderSearchBar('desktop')}
          </div>

          {/* Utility Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            <div className="relative hidden lg:block">
              <button
                type="button"
                aria-expanded={catDropdownOpen}
                onClick={() => setCatDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-[6px] px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted"
              >
                <span>Categories</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {catDropdownOpen && (
                <div
                  className="absolute right-0 top-full mt-1 w-60 rounded-lg border border-border bg-surface p-2.5 shadow-drawer z-50"
                  onMouseLeave={() => setCatDropdownOpen(false)}
                >
                  <Link
                    to="/categories"
                    onClick={() => setCatDropdownOpen(false)}
                    className="block rounded px-2.5 py-1.5 text-xs font-semibold text-sage-dark hover:bg-surface-muted"
                  >
                    All Categories →
                  </Link>
                  {(parentCategories.length > 0 ? parentCategories : QUICK_CATEGORY_LINKS.slice(0, 7)).map((cat) => (
                    <Link
                      key={cat.id || cat.to}
                      to={cat.slug ? `/category/${cat.slug}` : cat.to}
                      onClick={() => setCatDropdownOpen(false)}
                      className="block rounded px-2.5 py-1.5 text-sm text-ink hover:bg-surface-muted"
                    >
                      {cat.name || cat.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistItems.length} items)`}
              className="relative flex h-11 items-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <Heart className="h-5 w-5" strokeWidth={1.6} />
              <span className="hidden xl:inline">Wishlist</span>
              {wishlistItems.length > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blush px-1 text-[10px] font-semibold text-ink">
                  {wishlistItems.length}
                </span>
              )}
            </Link>

            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'My Account' : 'Sign in'}
              className="flex h-11 items-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <User className="h-5 w-5" strokeWidth={1.6} />
              <span className="hidden sm:inline">{user ? (customerProfile?.full_name?.split(' ')[0] || 'Account') : 'Sign In'}</span>
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Shopping bag (${itemCount} items)`}
              className="relative flex h-11 items-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <ShoppingBag className="h-5 w-5" strokeWidth={1.6} />
              <span className="hidden xl:inline">Cart</span>
              {itemCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white tabular-nums">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Search Row */}
        <div className="md:hidden border-t border-border/60 px-4 py-2 bg-surface">
          {renderSearchBar('mobile')}
        </div>

        {/* Desktop Quick Category Discovery Bar */}
        <nav
          aria-label="Quick categories"
          className="hidden md:block border-t border-border/70 bg-canvas/70"
        >
          <div className="mx-auto flex max-w-[1320px] items-center gap-6 overflow-x-auto px-6 lg:px-10 py-2 text-xs">
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                `shrink-0 font-medium transition-colors hover:text-sage-dark ${isActive ? 'text-ink underline underline-offset-4' : 'text-ink-muted'}`
              }
            >
              All Products
            </NavLink>
            <NavLink
              to="/shop?flag=new_arrival"
              className="shrink-0 font-medium text-ink-muted hover:text-sage-dark"
            >
              New Arrivals
            </NavLink>
            {QUICK_CATEGORY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `shrink-0 transition-colors hover:text-sage-dark ${isActive ? 'font-semibold text-ink underline underline-offset-4' : 'text-ink-muted'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Deep Sage Footer */}
      <footer className="bg-sage-dark text-white mt-14">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-3">
              <p className="font-serif text-2xl font-semibold">{storeDisplayName}</p>
              <p className="text-sm text-white/85">{settings?.tagline || 'Shop Happy, Live Happy.'}</p>
              <p className="text-xs text-white/70">
                India&apos;s warm editorial multi-brand marketplace across fashion, electronics, beauty, footwear, accessories &amp; home living.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/90 mb-3">Shop</h3>
              <ul className="space-y-2 text-sm text-white/80">
                <li><Link to="/shop" className="hover:text-white">All Products</Link></li>
                <li><Link to="/categories" className="hover:text-white">Categories</Link></li>
                <li><Link to="/shop?flag=new_arrival" className="hover:text-white">New Arrivals</Link></li>
                <li><Link to="/shop?flag=bestseller" className="hover:text-white">Best Sellers</Link></li>
                <li><Link to="/brands" className="hover:text-white">Brands</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/90 mb-3">Customer Care</h3>
              <ul className="space-y-2 text-sm text-white/80">
                <li><Link to="/account" className="hover:text-white">{user ? (customerProfile?.full_name || 'My Account') : 'Sign In / Register'}</Link></li>
                <li><Link to="/account/orders" className="hover:text-white">Order Tracking</Link></li>
                <li><Link to="/about" className="hover:text-white">About ZOVII</Link></li>
                <li><Link to="/contact" className="hover:text-white">Contact &amp; Support</Link></li>
                <li><Link to="/policies/shipping" className="hover:text-white">Shipping Policy</Link></li>
                <li><Link to="/policies/returns" className="hover:text-white">Return Policy</Link></li>
                <li><Link to="/admin/login" className="hover:text-white font-medium text-white">Admin &amp; Staff Portal →</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/90 mb-3">Newsletter</h3>
              <p className="text-xs text-white/80 mb-3">Receive curated arrivals and seasonal offers from ZOVII.</p>
              <form onSubmit={handleNewsletterSubmit} className="space-y-2">
                <label htmlFor="footer-newsletter" className="sr-only">Email address</label>
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full min-h-[42px] rounded-[6px] border border-white/25 bg-white/10 px-3 text-sm text-white placeholder:text-white/60 focus:border-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="w-full min-h-[40px] rounded-[6px] bg-white px-4 text-xs font-semibold text-ink hover:bg-canvas transition-colors"
                >
                  {subscribing ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-white/75">
            <p>© {new Date().getFullYear()} {storeDisplayName}. All rights reserved.</p>
            <div className="flex flex-wrap gap-5">
              <Link to="/policies/privacy" className="hover:text-white">Privacy Policy</Link>
              <Link to="/policies/terms" className="hover:text-white">Terms &amp; Conditions</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (App-like experience) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-border bg-surface/95 backdrop-blur-sm md:hidden"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'font-semibold text-sage-dark' : 'text-ink-muted'}`
          }
        >
          <Home className="h-5 w-5" strokeWidth={1.6} />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/categories"
          className={({ isActive }) =>
            `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'font-semibold text-sage-dark' : 'text-ink-muted'}`
          }
        >
          <LayoutGrid className="h-5 w-5" strokeWidth={1.6} />
          <span>Categories</span>
        </NavLink>
        <NavLink
          to="/wishlist"
          className={({ isActive }) =>
            `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'font-semibold text-sage-dark' : 'text-ink-muted'}`
          }
        >
          <Heart className="h-5 w-5" strokeWidth={1.6} />
          <span>Wishlist</span>
          {wishlistItems.length > 0 && (
            <span className="absolute top-1.5 right-3.5 flex h-4 min-w-[14px] items-center justify-center rounded-full bg-blush px-1 text-[9px] font-bold text-ink">
              {wishlistItems.length}
            </span>
          )}
        </NavLink>
        <NavLink
          to={user ? '/account' : '/login'}
          className={({ isActive }) =>
            `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] ${isActive ? 'font-semibold text-sage-dark' : 'text-ink-muted'}`
          }
        >
          <User className="h-5 w-5" strokeWidth={1.6} />
          <span>Account</span>
        </NavLink>
        <button
          type="button"
          onClick={openDrawer}
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] text-ink-muted"
        >
          <ShoppingBag className="h-5 w-5" strokeWidth={1.6} />
          <span>Cart</span>
          {itemCount > 0 && (
            <span className="absolute top-1.5 right-3.5 flex h-4 min-w-[14px] items-center justify-center rounded-full bg-ink px-1 text-[9px] font-bold text-white tabular-nums">
              {itemCount}
            </span>
          )}
        </button>
      </nav>

      {/* Mobile Menu Drawer */}
      <Drawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} title="Menu" width="max-w-xs">
        <nav className="space-y-4">
          <div className="space-y-1">
            <Link to="/" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">Home</Link>
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">Shop All</Link>
            <Link to="/categories" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">Categories</Link>
            <Link to="/brands" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">Brands</Link>
            <Link to="/wishlist" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">Wishlist ({wishlistItems.length})</Link>
            <Link to={user ? '/account' : '/login'} onClick={() => setMobileMenuOpen(false)} className="block py-2 text-base font-medium">
              {user ? 'My Account' : 'Sign In / Register'}
            </Link>
          </div>
          <div className="border-t border-border pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">Shop by Category</p>
            <div className="space-y-1">
              {(parentCategories.length > 0 ? parentCategories : QUICK_CATEGORY_LINKS.slice(0, 7)).map((c) => (
                <Link
                  key={c.id || c.to}
                  to={c.slug ? `/category/${c.slug}` : c.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-1.5 text-sm text-ink-muted hover:text-ink"
                >
                  {c.name || c.label}
                </Link>
              ))}
            </div>
          </div>
        </nav>
      </Drawer>

      {/* Cart Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={`Shopping Bag (${itemCount})`}
        width="max-w-md"
        footer={
          cartItems.length > 0 && (
            <div className="w-full space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-muted">Estimated Subtotal</span>
                <span className="font-semibold text-ink tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    closeDrawer();
                    navigate('/cart');
                  }}
                >
                  View Bag
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    closeDrawer();
                    navigate('/checkout');
                  }}
                >
                  Checkout
                </Button>
              </div>
            </div>
          )
        }
      >
        {cartItems.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <ShoppingBag className="mx-auto h-10 w-10 text-ink-muted opacity-60" />
            <p className="font-serif text-xl text-ink">Your shopping bag is empty</p>
            <p className="text-xs text-ink-muted">Explore curated collections across fashion, beauty, electronics, and home.</p>
            <Button
              size="sm"
              onClick={() => {
                closeDrawer();
                navigate('/shop');
              }}
            >
              Start Shopping
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {cartItems.map((item) => (
              <div key={item.id} className="flex gap-3 py-3.5">
                <div className="h-20 w-16 shrink-0 overflow-hidden rounded border border-border bg-surface-muted flex items-center justify-center">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <ShoppingBag className="h-4 w-4 text-ink-muted" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <Link
                    to={`/product/${item.slug}`}
                    onClick={closeDrawer}
                    className="block text-sm font-medium text-ink truncate hover:underline"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-ink-muted">{item.variantTitle}</p>
                  <p className="text-xs font-semibold text-ink tabular-nums">{formatCurrency(item.unitPrice)}</p>
                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center rounded border border-border">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="px-2.5 py-1 text-xs hover:bg-surface-muted"
                      >
                        −
                      </button>
                      <span className="px-2.5 text-xs tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="px-2.5 py-1 text-xs hover:bg-surface-muted"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
