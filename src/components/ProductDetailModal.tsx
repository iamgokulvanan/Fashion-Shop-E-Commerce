import React, { useEffect, useState } from 'react';
import {
  Check,
  Heart,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { Product } from '../types';
import {
  formatINR,
  formatReviewCount,
  getDiscountPercent,
  getEffectivePrice,
} from '../types';
import { getColorHex, getColorVisualEffect } from '../utils/colorSwatch';

export function ProductDetailModal() {
  const {
    selectedProductId,
    closeProduct,
    addToCart,
    wishlistIds,
    toggleWishlist,
    user,
    openAuth,
    showToast,
    setCartOpen,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!selectedProductId) {
      setProduct(null);
      return;
    }
    let active = true;
    setLoading(true);
    setQuantity(1);
    api
      .getProductById(selectedProductId)
      .then((res) => {
        if (!active) return;
        setProduct(res.data);
        setSelectedSize(res.data.sizes[0] || 'One Size');
        setSelectedColor(res.data.colors[0] || 'Default');
      })
      .catch((err) => {
        if (active) showToast((err as Error).message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedProductId, showToast]);

  if (!selectedProductId) return null;

  const isWishlisted = product ? wishlistIds.includes(product.id) : false;
  const effectivePrice = product ? getEffectivePrice(product) : 0;
  const discountPct = product ? getDiscountPercent(product.price, product.discountPrice) : 0;

  const handleAdd = async () => {
    if (!product) return;
    await addToCart(product, quantity, selectedSize, selectedColor);
    closeProduct();
    setCartOpen(true);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!user) {
      showToast('Please sign in to post a review.', 'info');
      openAuth('login');
      return;
    }
    if (reviewComment.trim().length < 3) {
      showToast('Please write at least a short comment.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.addReview(product.id, reviewRating, reviewComment.trim());
      const refreshed = await api.getProductById(product.id);
      setProduct(refreshed.data);
      setReviewComment('');
      showToast('Thank you for your review!');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product ? product.name : 'Product details'}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeProduct();
      }}
    >
      <div className="bg-white rounded-t-[24px] sm:rounded-[20px] max-w-[920px] w-full max-h-[92dvh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 backdrop-blur border-b border-stone-200/80">
          <span className="text-xs font-medium text-stone-500">
            {product ? `${product.brand} · ${product.category}` : 'Product Details'}
          </span>
          <button
            type="button"
            onClick={closeProduct}
            aria-label="Close product details"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-[#191716]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !product ? (
          <div className="p-12 text-center text-stone-500 text-sm">Loading product details...</div>
        ) : (
          <div className="p-5 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-7 sm:space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
              {/* Product Gallery with dynamic real-time color switching */}
              <div className="relative aspect-[4/3.6] rounded-[16px] overflow-hidden bg-[#f4f2ef]">
                {(() => {
                  const colorFx = getColorVisualEffect(selectedColor, product.colors[0]);
                  return (
                    <>
                      <img
                        src={product.images[0]}
                        alt={`${product.name} in ${selectedColor}`}
                        referrerPolicy="no-referrer"
                        style={{ filter: colorFx.filter }}
                        className="w-full h-full object-cover object-center transition-all duration-300"
                      />
                      {colorFx.overlayColor && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none transition-all duration-300"
                          style={{
                            backgroundColor: colorFx.overlayColor,
                            opacity: colorFx.overlayOpacity,
                            mixBlendMode: colorFx.blendMode,
                          }}
                        />
                      )}
                    </>
                  );
                })()}
                {selectedColor && (
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 bg-white/90 backdrop-blur-sm text-[#191716] text-xs font-semibold px-2.5 py-1 rounded-full shadow-sm">
                    <span
                      className="w-3 h-3 rounded-full border border-stone-300"
                      style={{ backgroundColor: getColorHex(selectedColor) }}
                    />
                    {selectedColor}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="absolute top-3 left-3 bg-[#1f8a4c] text-white text-xs font-bold px-2.5 py-1 rounded-full tabular-nums">
                    Save {discountPct}%
                  </span>
                )}
              </div>

              {/* Purchase Module */}
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-[28px] sm:text-[32px] font-bold text-[#191716] leading-tight">
                    {product.name}
                  </h2>
                  <div className="mt-2 flex items-center gap-2 text-sm text-stone-600 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#191716]">
                      <Star className="w-4 h-4 fill-[#d99326] text-[#d99326]" />
                      {product.rating.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatReviewCount(product.reviewCount)} reviews</span>
                    <span aria-hidden="true">·</span>
                    <span className={product.stock > 0 ? 'text-[#1f8a4c] font-medium' : 'text-[#d92d20] font-medium'}>
                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-[28px] font-bold text-[#191716]">
                    {formatINR(effectivePrice)}
                  </span>
                  {discountPct > 0 && (
                    <span className="text-lg text-stone-400 line-through">
                      {formatINR(product.price)}
                    </span>
                  )}
                </div>

                <p className="text-[14.5px] leading-relaxed text-stone-600">
                  {product.description}
                </p>

                {/* Sizes */}
                <div>
                  <span className="text-xs font-semibold text-[#191716] block mb-2">
                    Size: {selectedSize}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-[46px] px-3 py-1.5 rounded-lg text-[13px] font-medium border transition-colors ${
                          selectedSize === size
                            ? 'bg-[#191716] text-white border-[#191716]'
                            : 'bg-white text-stone-700 border-stone-300 hover:border-[#191716]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Colors */}
                <div>
                  <span className="text-xs font-semibold text-[#191716] block mb-2">
                    Color: {selectedColor}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all ${
                          selectedColor === color
                            ? 'bg-[#f4e9dc] text-[#191716] border-[#b98a4b] ring-1 ring-[#b98a4b]'
                            : 'bg-white text-stone-700 border-stone-300 hover:border-stone-500'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                          style={{ backgroundColor: getColorHex(color) }}
                        />
                        {color}
                        {selectedColor === color && <Check className="w-3.5 h-3.5 text-[#b98a4b]" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity + Actions */}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center border border-stone-300 rounded-full h-11 px-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-stone-100"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                      aria-label="Increase quantity"
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-stone-100"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={handleAdd}
                    className="flex-1 min-w-[160px] h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:bg-stone-300 text-white text-sm font-semibold px-6 transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Add to Cart
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className="w-11 h-11 rounded-full border border-stone-300 flex items-center justify-center hover:bg-stone-50 transition-colors"
                  >
                    <Heart
                      className="w-5 h-5"
                      fill={isWishlisted ? '#d92d20' : 'none'}
                      stroke={isWishlisted ? '#d92d20' : '#191716'}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Customer Reviews */}
            <div className="pt-6 border-t border-stone-200 grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="font-display text-xl font-bold text-[#191716] mb-4">
                  Customer Reviews ({product.reviews?.length || 0})
                </h3>
                <div className="space-y-4">
                  {product.reviews && product.reviews.length > 0 ? (
                    product.reviews.map((rev) => (
                      <div key={rev.id} className="pb-4 border-b border-stone-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#191716] inline-flex items-center gap-1.5 flex-wrap">
                            {rev.userName}
                            {rev.verifiedPurchase && (
                              <span className="text-[10px] font-semibold text-[#1f8a4c] bg-emerald-50 px-1.5 py-0.5 rounded-full">
                                Verified Purchase
                              </span>
                            )}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#191716] tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-[#d99326] text-[#d99326]" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13.5px] text-stone-600 leading-relaxed">
                          {rev.comment}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-stone-500">
                      No written reviews yet. Be the first to share your thoughts.
                    </p>
                  )}
                </div>
              </div>

              <form onSubmit={handleReviewSubmit} className="space-y-3 bg-[#f9f6f2] p-5 rounded-[14px]">
                <h3 className="text-[15px] font-bold text-[#191716]">Write a Review</h3>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="p-1 focus:outline-none"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating
                            ? 'fill-[#d99326] text-[#d99326]'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="How does it fit and feel?"
                  aria-label="Review comment"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-[#191716] focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="h-10 px-5 rounded-full bg-[#b98a4b] hover:bg-[#9c7138] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                >
                  {submittingReview ? 'Posting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
