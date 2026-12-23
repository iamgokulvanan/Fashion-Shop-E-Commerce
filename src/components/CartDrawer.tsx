import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../types';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    setCheckoutOpen,
    navigateToShop,
  } = useStore();

  if (!cartOpen) return null;

  const progressPct = Math.min(100, Math.round((cart.subtotal / 999) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <div className="w-full max-w-[420px] bg-white h-[100dvh] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#191716]">Your Bag</h2>
            <p className="text-xs text-stone-500 tabular-nums">{cart.itemCount} item(s)</p>
          </div>
          <div className="flex items-center gap-2">
            {cart.items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-stone-500 hover:text-[#d92d20] transition-colors px-2 py-1"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setCartOpen(false)}
              aria-label="Close shopping cart"
              className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Free shipping indicator */}
        {cart.items.length > 0 && (
          <div className="px-6 py-3 bg-[#f7f2eb] border-b border-[#eadfce]">
            <p className="text-[12.5px] font-medium text-[#2d241b] tabular-nums">
              {cart.amountToFreeShipping > 0
                ? `Add ${formatINR(cart.amountToFreeShipping)} more for free shipping.`
                : 'You unlocked free shipping on this order.'}
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-[#e3d4c0] overflow-hidden">
              <div
                className="h-full bg-[#b98a4b] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-3">
              <ShoppingBag className="w-12 h-12 text-stone-300" strokeWidth={1.3} />
              <p className="font-display text-lg font-semibold text-[#191716]">Your bag is empty</p>
              <p className="text-sm text-stone-500 max-w-[240px]">
                Explore new arrivals and curated styles to start building your order.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigateToShop({ category: 'all' });
                }}
                className="mt-2 px-6 py-2.5 rounded-full bg-[#191716] text-white text-sm font-semibold"
              >
                Browse Shop
              </button>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                className="flex gap-3.5 pb-4 border-b border-stone-100"
              >
                <div className="w-20 h-20 rounded-[10px] bg-[#f4f2ef] overflow-hidden shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#191716] truncate">{item.name}</h3>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {item.selectedSize} · {item.selectedColor}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item)}
                      aria-label={`Remove ${item.name}`}
                      className="text-stone-400 hover:text-[#d92d20] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center border border-stone-200 rounded-full h-8">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item, item.quantity - 1)}
                        aria-label={`Decrease quantity for ${item.name}`}
                        className="w-7 h-7 flex items-center justify-center hover:bg-stone-100 rounded-full"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item, item.quantity + 1)}
                        aria-label={`Increase quantity for ${item.name}`}
                        className="w-7 h-7 flex items-center justify-center hover:bg-stone-100 rounded-full"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-[#191716] tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Summary footer */}
        {cart.items.length > 0 && (
          <div className="px-5 sm:px-6 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-stone-200 bg-white space-y-3">
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Shipping</span>
                <span className={cart.shippingFee === 0 ? 'text-[#1f8a4c] font-medium' : ''}>
                  {cart.shippingFee === 0 ? 'Free' : formatINR(cart.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-[16px] font-bold text-[#191716] pt-2 border-t border-stone-100">
                <span>Total</span>
                <span>{formatINR(cart.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setCheckoutOpen(true);
              }}
              className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
