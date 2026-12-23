import { ArrowRight } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CategoryStrip } from './components/CategoryStrip';
import { CheckoutModal } from './components/CheckoutModal';
import { Header } from './components/Header';
import { AboutView, ContactView } from './components/InfoPages';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { NewsletterFooter, PromoBanners } from './components/PromoAndNewsletter';
import { ShopView } from './components/ShopView';
import { WishlistDrawer } from './components/WishlistDrawer';
import { StoreProvider, useStore } from './context/StoreContext';
import { HeroBanner } from './components/HeroBanner';

function HomeView() {
  const { products, loadingCatalog, navigateToShop } = useStore();
  const trending = products.filter((p) => p.trending).slice(0, 6);
  const displayProducts = trending.length >= 6 ? trending : products.slice(0, 6);

  return (
    <main className="flex-1 w-full">
      <HeroBanner />
      <CategoryStrip />

      {/* Trending Products 6-column row matching reference */}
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
            <span>View All</span>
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
            {displayProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <PromoBanners />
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
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-full text-[13px] font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate ${toneClass}`}
    >
      {toast.text}
    </div>
  );
}

function AppShell() {
  const { activePage } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#191716]">
      <Header />

      {activePage === 'home' && <HomeView />}
      {activePage === 'shop' && <ShopView />}
      {activePage === 'about' && <AboutView />}
      {activePage === 'contact' && <ContactView />}
      {activePage === 'admin' && <AdminDashboard />}

      <NewsletterFooter />

      <ProductDetailModal />
      <CartDrawer />
      <WishlistDrawer />
      <CheckoutModal />
      <AuthModal />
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
