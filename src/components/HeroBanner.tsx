import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const SLIDES = [
  {
    kicker: 'New Arrivals',
    titleLead: 'Style Your World',
    titlePrefix: 'with ',
    titleHighlight: 'FashionHub',
    subtitle: 'Discover the latest trends in fashion. Shop smarter, look better.',
    cta: 'Shop Now',
    scriptTop: 'Be Trendy',
    scriptBottom: 'Be You',
    action: { category: 'all' as const, offers: false },
  },
  {
    kicker: 'Season Edit',
    titleLead: 'Tailored Layers',
    titlePrefix: 'for ',
    titleHighlight: 'Every Day',
    subtitle: 'Breathable cotton overshirts, refined dresses, and minimal footwear.',
    cta: 'Explore Collection',
    scriptTop: 'Effortless',
    scriptBottom: 'Craft',
    action: { category: 'men' as const, offers: false },
  },
  {
    kicker: 'Member Offers',
    titleLead: 'Up to 50% Off',
    titlePrefix: 'on ',
    titleHighlight: 'Curated Picks',
    subtitle: 'Refresh your wardrobe with limited-run pricing and free shipping over ₹999.',
    cta: 'Shop Deals',
    scriptTop: 'Smart',
    scriptBottom: 'Style',
    action: { category: 'all' as const, offers: true },
  },
];

export function HeroBanner() {
  const { navigateToShop } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const slide = SLIDES[slideIdx];

  return (
    <section
      aria-label="Featured fashion campaign"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3"
    >
      <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-r from-[#f4e9dc] via-[#f1e4d4] to-[#f8efe3] min-h-[268px] sm:min-h-[288px] lg:min-h-[296px] flex items-center">
        {/* Organic soft arc backdrop matching reference */}
        <div
          aria-hidden="true"
          className="absolute -bottom-24 left-[36%] w-[360px] h-[360px] rounded-full bg-[#e6d1b6]/55 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -top-20 right-[18%] w-[320px] h-[320px] rounded-full bg-[#ebd8be]/50 pointer-events-none"
        />

        {/* Hero Photography right side (desktop + subtle mobile editorial overlay) */}
        <div className="md:hidden absolute inset-0 pointer-events-none opacity-25">
          <img
            src="/assets/fashionhub/hero-models.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#f4e9dc] via-[#f4e9dc]/85 to-[#f4e9dc]/45" />
        </div>
        <div className="hidden md:block absolute inset-y-0 right-0 lg:right-[11%] w-[56%] lg:w-[49%] pointer-events-none">
          <img
            src="/assets/fashionhub/hero-models.jpg"
            alt="Models wearing modern black overshirt, knit sweater, and sunglasses"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-bottom scale-[1.03] origin-bottom"
          />
          <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#f2e5d5] to-transparent" />
          <div className="hidden lg:block absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-[#f7eee2] to-transparent" />
        </div>

        {/* Left Editorial Content */}
        <div className="relative z-10 w-full md:w-[54%] lg:w-[46%] px-6 sm:px-10 lg:px-12 py-6 sm:py-7">
          <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2d241b] bg-[#ede0cf]/85 px-3 py-1 rounded-full mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#b98a4b]" aria-hidden="true" />
            <span>{slide.kicker}</span>
          </div>

          <h1
            className="font-display text-[30px] sm:text-[44px] lg:text-[50px] font-bold leading-[1.06] tracking-[-0.02em] text-[#141210]"
            style={{ textWrap: 'balance' }}
          >
            {slide.titleLead}
            <br />
            {slide.titlePrefix}
            <span className="text-[#b98a4b]">{slide.titleHighlight}</span>
          </h1>

          <p className="mt-3 text-[14px] sm:text-[15px] leading-relaxed text-[#38312a] max-w-[370px]">
            {slide.subtitle}
          </p>

          <div className="mt-5 flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigateToShop(slide.action)}
              className="inline-flex items-center gap-2.5 bg-[#191716] hover:bg-[#2c2724] text-white text-[14px] font-semibold px-6 py-2.5 rounded-full transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b]"
            >
              <span>{slide.cta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.kicker}
                  type="button"
                  role="tab"
                  aria-selected={idx === slideIdx}
                  aria-label={`View slide ${idx + 1}: ${s.kicker}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    idx === slideIdx ? 'bg-[#191716]' : 'bg-[#c9bdaf] hover:bg-[#a99b8b]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Playful Script Accent right */}
        <div
          aria-hidden="true"
          className="hidden xl:flex absolute right-8 top-1/2 -translate-y-1/2 flex-col items-center -rotate-6 select-none pointer-events-none"
        >
          <span className="font-script text-[42px] leading-[0.9] text-[#191716] font-medium">
            {slide.scriptTop}
          </span>
          <span className="font-script text-[44px] leading-[0.9] text-[#191716] font-medium">
            {slide.scriptBottom}
          </span>
          <svg width="76" height="10" viewBox="0 0 76 10" fill="none" className="mt-1">
            <path
              d="M2 7C22 2 52 2 74 4"
              stroke="#191716"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
