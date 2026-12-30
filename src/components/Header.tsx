import React, { useState } from 'react';
import {
  Heart,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingCart,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

const OWNER_ADMIN_EMAIL = 'iamgokulvanan@gmail.com';

export function HangerLogo() {
  return (
    <svg
      width="32"
      height="24"
      viewBox="0 0 38 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M19 8.5C19 6.5 21.8 5.8 21.8 3.6C21.8 2.1 20.6 1 19 1C17.4 1 16.3 2.1 16.3 3.4"
        stroke="#191716"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M19 8.8L4.2 21.4C2.6 22.8 3.6 25.4 5.7 25.4H32.3C34.4 25.4 35.4 22.8 33.8 21.4L19 8.8Z"
        stroke="#191716"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M10.5 20.8H27.5" stroke="#191716" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Header() {
  const {
    user,
    cart,
    wishlistIds,
    activePage,
    selectedCategory,
    setActivePage,
    navigateToShop,
    searchQuery,
    setSearchQuery,
    setCartOpen,
    setWishlistOpen,
    openAuth,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOwnerAdmin =
    Boolean(user) &&
    user?.role === 'admin' &&
    user?.email.toLowerCase() === OWNER_ADMIN_EMAIL;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToShop({ category: 'all', search: searchQuery.trim() });
    setMobileMenuOpen(false);
  };

  const navItems: Array<{
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      label: 'Home',
      active: activePage === 'home',
      onClick: () => {
        setActivePage('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      label: 'Shop',
      active: activePage === 'shop' && selectedCategory === 'all',
      onClick: () => navigateToShop({ category: 'all' }),
    },
    {
      label: 'Men',
      active: activePage === 'shop' && selectedCategory === 'men',
      onClick: () => navigateToShop({ category: 'men' }),
    },
    {
      label: 'Women',
      active: activePage === 'shop' && selectedCategory === 'women',
      onClick: () => navigateToShop({ category: 'women' }),
    },
    {
      label: 'Kids',
      active: activePage === 'shop' && selectedCategory === 'kids',
      onClick: () => navigateToShop({ category: 'kids' }),
    },
    {
      label: 'Accessories',
      active: activePage === 'shop' && selectedCategory === 'accessories',
      onClick: () => navigateToShop({ category: 'accessories' }),
    },
    {
      label: 'About',
      active: activePage === 'about',
      onClick: () => {
        setActivePage('about');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      label: 'Contact',
      active: activePage === 'contact',
      onClick: () => {
        setActivePage('contact');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-stone-200/80">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-[60px] sm:h-[62px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setActivePage('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b] rounded-md"
          aria-label="FashionHub Home"
        >
          <HangerLogo />
          <span className="font-display text-[19px] sm:text-[22px] font-bold tracking-tight text-[#191716]">
            Fashion<span className="text-[#b98a4b]">Hub</span>
          </span>
        </button>

        {/* Primary Nav */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`relative py-1 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b] rounded ${
                item.active ? 'text-[#191716]' : 'text-stone-600 hover:text-[#191716]'
              }`}
            >
              {item.label}
              {item.active && (
                <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#b98a4b] rounded-full" />
              )}
            </button>
          ))}
        </nav>

        {/* Search + Utility Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
            <Search
              className="w-4 h-4 text-stone-500 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for products..."
              aria-label="Search for products"
              className="w-[180px] xl:w-[230px] h-9 pl-9 pr-3 rounded-full bg-[#f5f3f0] text-[13px] text-[#191716] placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#b98a4b]/60 transition-all"
            />
          </form>

          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            aria-label={`Wishlist (${wishlistIds.length} items)`}
            className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-stone-100 text-[#191716] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
          >
            <Heart className="w-[19px] h-[19px]" strokeWidth={1.8} />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#191716] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Shopping cart (${cart.itemCount} items)`}
            className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-stone-100 text-[#191716] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
          >
            <ShoppingCart className="w-[19px] h-[19px]" strokeWidth={1.8} />
            {cart.itemCount > 0 && (
              <span
                data-testid="cart-badge"
                className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#e02424] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
              >
                {cart.itemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (user) {
                openAuth('profile');
              } else {
                openAuth('login');
              }
            }}
            aria-label={user ? `Account (${user.name})` : 'Sign in or create account'}
            className="w-9 h-9 rounded-full bg-[#7c5c39] text-white flex items-center justify-center hover:bg-[#664a2c] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
          >
            {user ? (
              <span className="text-[13px] font-semibold uppercase">
                {user.name.slice(0, 1)}
              </span>
            ) : (
              <UserIcon className="w-[18px] h-[18px]" strokeWidth={2} />
            )}
          </button>

          {isOwnerAdmin && (
            <button
              type="button"
              onClick={() => {
                setActivePage('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#191716] hover:bg-[#2f2a27] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#d4a562]" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full hover:bg-stone-100 text-[#191716] transition-colors shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-3">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-2.5" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for products..."
              aria-label="Search for products"
              className="w-full h-10 pl-10 pr-4 rounded-full bg-[#f5f3f0] text-sm text-[#191716] focus:outline-none focus:ring-2 focus:ring-[#b98a4b]/60"
            />
          </form>
          <div className="grid grid-cols-2 gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.onClick();
                  setMobileMenuOpen(false);
                }}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-[#f4e9dc] text-[#191716]'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {user ? (
            <div className="flex gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => {
                  openAuth('profile');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 text-center px-3 py-2.5 rounded-full text-sm font-semibold bg-[#f5f3f0] text-[#191716]"
              >
                My Account
              </button>
              {isOwnerAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePage('admin');
                    setMobileMenuOpen(false);
                  }}
                  className="flex-1 text-center px-3 py-2.5 rounded-full text-sm font-semibold bg-[#191716] text-white inline-flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#d4a562]" />
                  Admin
                </button>
              )}
            </div>
          ) : (
            <div className="flex gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => {
                  openAuth('login');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 text-center px-3 py-2.5 rounded-full text-sm font-semibold bg-[#191716] text-white"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  openAuth('register');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 text-center px-3 py-2.5 rounded-full text-sm font-semibold border border-stone-300 text-[#191716]"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
