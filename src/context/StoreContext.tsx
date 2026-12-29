import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api';
import type {
  ActivePage,
  CartItem,
  CartSummary,
  Category,
  Order,
  Product,
  User,
} from '../types';
import { getEffectivePrice } from '../types';

const EMPTY_CART: CartSummary = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  totalAmount: 0,
  amountToFreeShipping: 999,
};

function computeGuestCart(items: CartItem[]): CartSummary {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const shippingFee = subtotal <= 0 ? 0 : subtotal >= 999 ? 0 : 99;
  return {
    items: items.map((i) => ({ ...i, lineTotal: i.unitPrice * i.quantity })),
    itemCount,
    subtotal,
    shippingFee,
    totalAmount: subtotal + shippingFee,
    amountToFreeShipping: subtotal >= 999 ? 0 : Math.max(0, 999 - subtotal),
  };
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  user: User | null;
  categories: Category[];
  products: Product[];
  cart: CartSummary;
  wishlistIds: string[];
  wishlistProducts: Product[];
  loadingCatalog: boolean;
  activePage: ActivePage;
  selectedCategory: string;
  searchQuery: string;
  offersOnly: boolean;
  selectedProductId: string | null;
  cartOpen: boolean;
  wishlistOpen: boolean;
  authOpen: boolean;
  authInitialTab: 'login' | 'register' | 'admin-setup' | 'profile';
  checkoutOpen: boolean;
  lastOrder: Order | null;
  toast: ToastMessage | null;

  setActivePage: (page: ActivePage) => void;
  navigateToShop: (opts?: { category?: string; search?: string; offers?: boolean }) => void;
  setSearchQuery: (q: string) => void;
  openProduct: (productId: string) => void;
  closeProduct: () => void;
  setCartOpen: (open: boolean) => void;
  setWishlistOpen: (open: boolean) => void;
  openAuth: (tab?: 'login' | 'register' | 'admin-setup' | 'profile') => void;
  closeAuth: () => void;
  setCheckoutOpen: (open: boolean) => void;
  setLastOrder: (order: Order | null) => void;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;

  refreshCatalog: () => Promise<void>;
  addToCart: (product: Product, quantity?: number, size?: string, color?: string) => Promise<void>;
  updateCartQty: (item: CartItem, quantity: number) => Promise<void>;
  removeFromCart: (item: CartItem) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  syncGuestDataAfterAuth: (token: string, authedUser: User) => Promise<void>;
  logout: () => void;
  updateUserState: (updated: User) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [offersOnly, setOffersOnly] = useState<boolean>(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'register' | 'admin-setup' | 'profile'>('login');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      setLoadingCatalog(true);
      const [catRes, prodRes] = await Promise.all([
        api.getCategories(),
        api.getProducts({ limit: 48 }),
      ]);
      setCategories(catRes.data || []);
      setProducts(prodRes.data || []);
    } catch (err) {
      showToast((err as Error).message || 'Could not load catalog.', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Restore saved authenticated session across page refreshes
  useEffect(() => {
    const savedToken = getAuthToken();
    if (!savedToken) return;

    let active = true;
    api
      .getProfile()
      .then(async (res) => {
        if (!active) return;
        setUser(res.data.user);
        try {
          const [cartRes, wlRes] = await Promise.all([api.getCart(), api.getWishlist()]);
          if (!active) return;
          setCart(cartRes.data);
          setWishlistIds(wlRes.data.productIds);
        } catch {
          // Leave default empty cart/wishlist if secondary load fails
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const navigateToShop = useCallback(
    (opts?: { category?: string; search?: string; offers?: boolean }) => {
      setSelectedCategory(opts?.category ?? 'all');
      setSearchQuery(opts?.search ?? '');
      setOffersOnly(Boolean(opts?.offers));
      setActivePage('shop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const addToCart = useCallback(
    async (product: Product, quantity = 1, size?: string, color?: string) => {
      const selectedSize = size || product.sizes[0] || 'One Size';
      const selectedColor = color || product.colors[0] || 'Default';

      if (user) {
        try {
          const res = await api.addToCart(product.id, quantity, selectedSize, selectedColor);
          setCart(res.data);
          showToast(`Added ${product.name} to cart`);
        } catch (err) {
          showToast((err as Error).message, 'error');
        }
        return;
      }

      // Guest bag state syncs to backend /api/cart upon sign-in
      setCart((prev) => {
        const nextItems = [...prev.items];
        const idx = nextItems.findIndex(
          (i) =>
            i.productId === product.id &&
            i.selectedSize === selectedSize &&
            i.selectedColor === selectedColor
        );
        const unitPrice = getEffectivePrice(product);
        if (idx >= 0) {
          const newQty = nextItems[idx].quantity + quantity;
          if (newQty > product.stock) {
            showToast(`Only ${product.stock} left in stock.`, 'error');
            return prev;
          }
          nextItems[idx] = { ...nextItems[idx], quantity: newQty };
        } else {
          if (quantity > product.stock) {
            showToast(`Only ${product.stock} left in stock.`, 'error');
            return prev;
          }
          nextItems.push({
            productId: product.id,
            name: product.name,
            brand: product.brand,
            image: product.images[0] || '',
            unitPrice,
            originalPrice: product.price,
            quantity,
            selectedSize,
            selectedColor,
            lineTotal: unitPrice * quantity,
            stock: product.stock,
          });
        }
        showToast(`Added ${product.name} to cart`);
        return computeGuestCart(nextItems);
      });
    },
    [user, showToast]
  );

  const updateCartQty = useCallback(
    async (item: CartItem, quantity: number) => {
      if (user) {
        try {
          const res = await api.updateCartItem(
            item.productId,
            quantity,
            item.selectedSize,
            item.selectedColor
          );
          setCart(res.data);
        } catch (err) {
          showToast((err as Error).message, 'error');
        }
        return;
      }

      setCart((prev) => {
        const nextItems =
          quantity <= 0
            ? prev.items.filter(
                (i) =>
                  !(
                    i.productId === item.productId &&
                    i.selectedSize === item.selectedSize &&
                    i.selectedColor === item.selectedColor
                  )
              )
            : prev.items.map((i) =>
                i.productId === item.productId &&
                i.selectedSize === item.selectedSize &&
                i.selectedColor === item.selectedColor
                  ? { ...i, quantity: Math.min(quantity, i.stock) }
                  : i
              );
        return computeGuestCart(nextItems);
      });
    },
    [user, showToast]
  );

  const removeFromCart = useCallback(
    async (item: CartItem) => {
      if (user) {
        try {
          const res = await api.removeCartItem(
            item.productId,
            item.selectedSize,
            item.selectedColor
          );
          setCart(res.data);
          showToast('Removed item from cart', 'info');
        } catch (err) {
          showToast((err as Error).message, 'error');
        }
        return;
      }
      setCart((prev) =>
        computeGuestCart(
          prev.items.filter(
            (i) =>
              !(
                i.productId === item.productId &&
                i.selectedSize === item.selectedSize &&
                i.selectedColor === item.selectedColor
              )
          )
        )
      );
      showToast('Removed item from cart', 'info');
    },
    [user, showToast]
  );

  const clearCart = useCallback(async () => {
    if (user) {
      try {
        const res = await api.clearCart();
        setCart(res.data);
      } catch (err) {
        showToast((err as Error).message, 'error');
      }
      return;
    }
    setCart(EMPTY_CART);
  }, [user, showToast]);

  const toggleWishlist = useCallback(
    async (product: Product) => {
      const exists = wishlistIds.includes(product.id);
      if (user) {
        try {
          const res = exists
            ? await api.removeFromWishlist(product.id)
            : await api.addToWishlist(product.id);
          setWishlistIds(res.data.productIds);
          showToast(
            exists ? `Removed ${product.name} from wishlist` : `Saved ${product.name} to wishlist`,
            exists ? 'info' : 'success'
          );
        } catch (err) {
          showToast((err as Error).message, 'error');
        }
        return;
      }

      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev]
      );
      showToast(
        exists ? `Removed ${product.name} from wishlist` : `Saved ${product.name} to wishlist`,
        exists ? 'info' : 'success'
      );
    },
    [user, wishlistIds, showToast]
  );

  const syncGuestDataAfterAuth = useCallback(
    async (token: string, authedUser: User) => {
      setAuthToken(token);
      setUser(authedUser);

      // Push any guest cart items into the authenticated server cart
      for (const item of cart.items) {
        try {
          await api.addToCart(item.productId, item.quantity, item.selectedSize, item.selectedColor);
        } catch {
          // Ignore individual stock mismatch during merge
        }
      }
      for (const pid of wishlistIds) {
        try {
          await api.addToWishlist(pid);
        } catch {
          // Ignore
        }
      }

      try {
        const [cartRes, wlRes] = await Promise.all([api.getCart(), api.getWishlist()]);
        setCart(cartRes.data);
        setWishlistIds(wlRes.data.productIds);
      } catch {
        // Leave existing state
      }
    },
    [cart.items, wishlistIds]
  );

  const logout = useCallback(() => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setCart(EMPTY_CART);
    setWishlistIds([]);
    if (activePage === 'admin') {
      setActivePage('home');
    }
    showToast('Signed out successfully.', 'info');
  }, [activePage, showToast]);

  return (
    <StoreContext.Provider
      value={{
        user,
        categories,
        products,
        cart,
        wishlistIds,
        wishlistProducts,
        loadingCatalog,
        activePage,
        selectedCategory,
        searchQuery,
        offersOnly,
        selectedProductId,
        cartOpen,
        wishlistOpen,
        authOpen,
        authInitialTab,
        checkoutOpen,
        lastOrder,
        toast,
        setActivePage,
        navigateToShop,
        setSearchQuery,
        openProduct: (id) => setSelectedProductId(id),
        closeProduct: () => setSelectedProductId(null),
        setCartOpen,
        setWishlistOpen,
        openAuth: (tab = 'login') => {
          setAuthInitialTab(tab);
          setAuthOpen(true);
        },
        closeAuth: () => setAuthOpen(false),
        setCheckoutOpen,
        setLastOrder,
        showToast,
        refreshCatalog,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        syncGuestDataAfterAuth,
        logout,
        updateUserState: setUser,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
