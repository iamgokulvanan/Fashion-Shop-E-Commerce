import React, { useState } from 'react';
import { Heart, ShoppingBag, ShoppingCart, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import {
  formatINR,
  formatReviewCount,
  getDiscountPercent,
  getEffectivePrice,
} from '../types';
import { getColorHex, getColorVisualEffect } from '../utils/colorSwatch';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { wishlistIds, toggleWishlist, addToCart, openProduct } = useStore();
  const [imgFailed, setImgFailed] = useState(false);
  const [activeColor, setActiveColor] = useState(product.colors[0] || '');

  const isWishlisted = wishlistIds.includes(product.id);
  const effectivePrice = getEffectivePrice(product);
  const discountPct = getDiscountPercent(product.price, product.discountPrice);
  const isGreenDiscount = discountPct >= 28;
  const colorEffect = getColorVisualEffect(activeColor, product.colors[0]);

  return (
    <article className="group flex flex-col bg-white rounded-[14px] border border-stone-200/80 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Image Surface with dynamic color tint preview */}
      <div className="relative aspect-[4/3] bg-[#f4f2ef] overflow-hidden">
        <button
          type="button"
          onClick={() => openProduct(product.id)}
          className="w-full h-full block relative focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#b98a4b]"
          aria-label={`View details for ${product.name}`}
        >
          {!imgFailed && product.images[0] ? (
            <>
              <img
                src={product.images[0]}
                alt={`${product.name} in ${activeColor || 'default color'}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                style={{ filter: colorEffect.filter }}
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-all duration-300"
              />
              {colorEffect.overlayColor && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none transition-all duration-300"
                  style={{
                    backgroundColor: colorEffect.overlayColor,
                    opacity: colorEffect.overlayOpacity,
                    mixBlendMode: colorEffect.blendMode,
                  }}
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#f4ece2] to-[#ebe1d5] text-stone-500 gap-2 p-4">
              <ShoppingBag className="w-8 h-8" strokeWidth={1.5} />
              <span className="text-xs font-medium text-center text-stone-700">{product.name}</span>
            </div>
          )}
        </button>

        {discountPct > 0 && (
          <span
            className={`absolute top-2.5 left-2.5 text-[11px] font-bold text-white px-2 py-0.5 rounded-full tabular-nums pointer-events-none ${
              isGreenDiscount ? 'bg-[#1f8a4c]' : 'bg-[#d92d20]'
            }`}
          >
            -{discountPct}%
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#191716] hover:bg-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
        >
          <Heart
            className="w-[16px] h-[16px]"
            strokeWidth={1.8}
            fill={isWishlisted ? '#d92d20' : 'none'}
            stroke={isWishlisted ? '#d92d20' : '#191716'}
          />
        </button>
      </div>

      {/* Product Info */}
      <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-2">
        <div>
          <button
            type="button"
            onClick={() => openProduct(product.id)}
            className="text-left w-full focus:outline-none focus-visible:underline"
          >
            <h3 className="text-[13px] sm:text-[13.5px] font-semibold text-[#191716] leading-snug truncate">
              {product.name}
            </h3>
          </button>

          {/* Interactive Color Swatches */}
          {product.colors.length > 1 && (
            <div className="mt-1.5 flex items-center gap-1.5" aria-label={`Colors for ${product.name}`}>
              {product.colors.slice(0, 5).map((color) => {
                const selected = color === activeColor;
                return (
                  <button
                    key={color}
                    type="button"
                    title={color}
                    aria-label={`Select color ${color}`}
                    aria-pressed={selected}
                    onClick={() => setActiveColor(color)}
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      selected
                        ? 'ring-2 ring-offset-1 ring-[#191716] scale-110 border-white'
                        : 'border-stone-300 hover:scale-110'
                    }`}
                    style={{ backgroundColor: getColorHex(color) }}
                  />
                );
              })}
            </div>
          )}

          <div className="mt-1.5 flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1 sm:gap-1.5 tabular-nums flex-wrap">
                <span className="text-[13.5px] sm:text-[14px] font-bold text-[#191716]">
                  {formatINR(effectivePrice)}
                </span>
                {discountPct > 0 && (
                  <span className="text-[11px] sm:text-[12px] text-stone-400 line-through">
                    {formatINR(product.price)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] sm:text-[11.5px] text-stone-600 tabular-nums">
                <Star className="w-3 h-3 fill-[#d99326] text-[#d99326] shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[#191716]">{product.rating.toFixed(1)}</span>
                <span className="text-stone-400 truncate">({formatReviewCount(product.reviewCount)})</span>
              </div>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => addToCart(product, 1, undefined, activeColor || product.colors[0])}
              aria-label={`Add ${product.name} (${activeColor}) to cart`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#191716] hover:bg-[#322d2a] disabled:bg-stone-300 text-white flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
            >
              <ShoppingCart className="w-[14px] h-[14px] sm:w-[15px] sm:h-[15px]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
