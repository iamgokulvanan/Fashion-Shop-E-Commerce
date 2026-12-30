import React, { Suspense, lazy, useEffect } from 'react';
import {
  ArrowRight,
  Heart,
  Home,
  ShoppingBag,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';
import { CategoryStrip } from './components/CategoryStrip';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { ProductCard } from './components/ProductCard';
import { NewsletterFooter, PromoBanners } from './components/PromoAndNewsletter';
import { StoreProvider, useStore } from './context/StoreContext';

// Code-split secondary views and modals so the initial homepage loads fast
const ShopView = lazy(() => import('./components/ShopView').then((m) => ({ default: m.ShopView })));
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const WishlistDrawer = lazy(() =>
  import('./components/WishlistDrawer').then((m) => ({ default: m.WishlistDrawer }))
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);
const ProductDetailModal = lazy(() =>
  import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal }))
);
const AboutView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.AboutView }))
);
const ContactView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.ContactView }))
);
const PrivacyView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.PrivacyView }))
);
const TermsView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.TermsView }))
);
const ShippingView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.ShippingView }))
);
const NotFoundView = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.NotFoundView }))
);

function HomeView() {
  const { products, loadingCatalog, navigateToShop } = useStore();
  const trending = products.filter((p) => p.trending).slice(0, 6);
  const displayTrending = trending.length >= 6 ? trending : products.slice(0, 6);
  const trendingIds = new Set(displayTrending.map((p) => p.id));
  const newArrivals = products.filter((p) => !trendingIds.has(p.id)).slice(0, 6);

  return (
    <main className="flex-1 w-full">
      <HeroBanner />
      <CategoryStrip />

      {/* Trending Products 6-column row */}
      <section
        aria-label="Trending products"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4"
      >
        <div className="flex items-center justify-between gap-4 mb-3.5">
          <h2 className="font-display text-[22px] sm:text-[26px] font-bold text-[#191716] tracking-tight">
            Trending Products
          </h2>
          <button
            type="button"
            onClick={() => navigateToShop({ category: 'all' })}
            className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#b98a4b] hover:text-[#9c7138] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View All ({products.length})</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[250px] rounded-[14px] bg-stone-100 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {displayTrending.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <div className="below-fold">
        <PromoBanners />
      </div>

      {/* New Arrivals 6-column row */}
      {!loadingCatalog && newArrivals.length > 0 && (
        <section
          aria-label="New arrivals"
          className="below-fold max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-8"
        >
          <div className="flex items-center justify-between gap-4 mb-3.5">
            <h2 className="font-display text-[22px] sm:text-[26px] font-bold text-[#191716] tracking-tight">
              New Arrivals
            </h2>
            <button
              type="button"
              onClick={() => navigateToShop({ category: 'all' })}
              className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#b98a4b] hover:text-[#9c7138] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Shop All</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function ToastBanner() {
  const { toast } = useStore();
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'bg-[#b42318] text-white'
      : toast.tone === 'info'
      ? 'bg-[#34302c] text-white'
      : 'bg-[#191716] text-white';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-full text-[13px] font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate ${toneClass}`}
    >
      {toast.text}
    </div>
  );
}

function MobileBottomNav() {
  const {
    user,
    cart,
    wishlistIds,
    activePage,
    setActivePage,
    navigateToShop,
    setWishlistOpen,
    setCartOpen,
    openAuth,
  } = useStore();

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-stone-200 safe-pb shadow-[0_-2px_10px_rgba(0,0,0,0.04)]"
    >
      <div className="grid grid-cols-5 h-14 max-w-[600px] mx-auto">
        <button
          type="button"
          onClick={() => {
            setActivePage('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium ${
            activePage === 'home' ? 'text-[#191716]' : 'text-stone-500'
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={activePage === 'home' ? 2.2 : 1.7} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => navigateToShop({ category: 'all' })}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium ${
            activePage === 'shop' ? 'text-[#191716]' : 'text-stone-500'
          }`}
        >
          <ShoppingBag className="w-5 h-5" strokeWidth={activePage === 'shop' ? 2.2 : 1.7} />
          <span>Shop</span>
        </button>

        <button
          type="button"
          onClick={() => setWishlistOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-stone-500"
        >
          <Heart className="w-5 h-5" strokeWidth={1.7} />
          {wishlistIds.length > 0 && (
            <span className="absolute top-1.5 right-[26%] min-w-[15px] h-[15px] px-1 rounded-full bg-[#191716] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {wishlistIds.length}
            </span>
          )}
          <span>Saved</span>
        </button>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-stone-500"
        >
          <ShoppingCart className="w-5 h-5" strokeWidth={1.7} />
          {cart.itemCount > 0 && (
            <span className="absolute top-1.5 right-[26%] min-w-[15px] h-[15px] px-1 rounded-full bg-[#e02424] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {cart.itemCount}
            </span>
          )}
          <span>Bag</span>
        </button>

        <button
          type="button"
          onClick={() => openAuth(user ? 'profile' : 'login')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-stone-500"
        >
          {user ? (
            <span className="w-5 h-5 rounded-full bg-[#7c5c39] text-white text-[10px] font-bold flex items-center justify-center uppercase">
              {user.name.slice(0, 1)}
            </span>
          ) : (
            <UserIcon className="w-5 h-5" strokeWidth={1.7} />
          )}
          <span className="truncate max-w-[60px]">{user ? user.name.split(' ')[0] : 'Sign In'}</span>
        </button>
      </div>
    </nav>
  );
}

function PageFallback() {
  return (
    <main className="flex-1 max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
      <div className="h-64 rounded-[18px] bg-stone-100 animate-pulse" />
    </main>
  );
}

function AppShell() {
  const { activePage, setActivePage, selectedProductId, cartOpen, wishlistOpen, checkoutOpen, authOpen } =
    useStore();

  useEffect(() => {
    if (window.location.pathname === '/admin') {
      setActivePage('admin');
    }
  }, [setActivePage]);

  const isAdminView = activePage === 'admin';

  return (
    <div
      className={`min-h-screen flex flex-col bg-white text-[#191716] ${
        isAdminView ? '' : 'pb-16 lg:pb-0'
      }`}
    >
      {!isAdminView && <Header />}

      <Suspense fallback={<PageFallback />}>
        {activePage === 'home' && <HomeView />}
        {activePage === 'shop' && <ShopView />}
        {activePage === 'about' && <AboutView />}
        {activePage === 'contact' && <ContactView />}
        {activePage === 'privacy' && <PrivacyView />}
        {activePage === 'terms' && <TermsView />}
        {activePage === 'shipping' && <ShippingView />}
        {activePage === 'admin' && <AdminDashboard />}
        {![
          'home',
          'shop',
          'about',
          'contact',
          'privacy',
          'terms',
          'shipping',
          'admin',
        ].includes(activePage) && <NotFoundView />}
      </Suspense>

      {!isAdminView && <NewsletterFooter />}
      {!isAdminView && <MobileBottomNav />}

      <Suspense fallback={null}>
        {selectedProductId && <ProductDetailModal />}
        {cartOpen && <CartDrawer />}
        {wishlistOpen && <WishlistDrawer />}
        {checkoutOpen && <CheckoutModal />}
        {authOpen && <AuthModal />}
      </Suspense>
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
