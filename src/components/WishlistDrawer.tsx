import React from 'react';
import { Heart, ShoppingCart, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getEffectivePrice } from '../types';

export function WishlistDrawer() {
  const {
    wishlistOpen,
    setWishlistOpen,
    wishlistProducts,
    toggleWishlist,
    addToCart,
    setCartOpen,
    openProduct,
  } = useStore();

  if (!wishlistOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Saved wishlist"
      onClick={(e) => {
        if (e.target === e.currentTarget) setWishlistOpen(false);
      }}
    >
      <div className="w-full max-w-[400px] bg-white h-[100dvh] flex flex-col shadow-2xl pb-[env(safe-area-inset-bottom)]">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#191716]">Saved Wishlist</h2>
            <p className="text-xs text-stone-500 tabular-nums">
              {wishlistProducts.length} saved item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWishlistOpen(false)}
            aria-label="Close wishlist"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {wishlistProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-3">
              <Heart className="w-12 h-12 text-stone-300" strokeWidth={1.3} />
              <p className="font-display text-lg font-semibold text-[#191716]">No saved items yet</p>
              <p className="text-sm text-stone-500 max-w-[240px]">
                Tap the heart icon on any product to keep your favorites close.
              </p>
            </div>
          ) : (
            wishlistProducts.map((product) => (
              <div key={product.id} className="flex gap-3.5 pb-4 border-b border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setWishlistOpen(false);
                    openProduct(product.id);
                  }}
                  className="w-20 h-20 rounded-[10px] bg-[#f4f2ef] overflow-hidden shrink-0"
                >
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#191716] truncate">
                        {product.name}
                      </h3>
                      <p className="text-sm font-bold text-[#191716] tabular-nums mt-0.5">
                        {formatINR(getEffectivePrice(product))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="text-stone-400 hover:text-[#d92d20] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await addToCart(product, 1);
                      setWishlistOpen(false);
                      setCartOpen(true);
                    }}
                    className="mt-2 self-start inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#191716] hover:bg-[#322d2a] text-white text-xs font-semibold transition-colors"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Move to Bag
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
