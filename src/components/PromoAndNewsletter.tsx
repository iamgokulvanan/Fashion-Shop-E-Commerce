import React, { useState } from 'react';
import {
  ArrowRight,
  Instagram,
  Mail,
  ShieldCheck,
  Truck,
  Youtube,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

export function PromoBanners() {
  const { navigateToShop } = useStore();

  return (
    <section
      aria-label="Current offers and store guarantees"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Dark Promotional Card */}
        <div className="relative overflow-hidden rounded-[16px] bg-[#1e1a18] min-h-[124px] flex items-center justify-between">
          <div className="relative z-10 px-6 sm:px-8 py-5 flex flex-col items-start gap-2.5">
            <div>
              <p className="font-display text-[28px] sm:text-[34px] font-bold leading-none text-white">
                Up to <span className="text-[#c59652]">50%</span>{' '}
                <span className="text-[22px] sm:text-[26px] font-semibold tracking-wide">OFF</span>
              </p>
              <p className="mt-1.5 text-[13px] text-stone-300">On Trendy Collections</p>
            </div>
            <button
              type="button"
              onClick={() => navigateToShop({ category: 'all', offers: true })}
              className="inline-flex items-center gap-1.5 bg-[#b98a4b] hover:bg-[#a67a3f] text-white text-[12.5px] font-semibold px-4 py-1.5 rounded-full transition-colors whitespace-nowrap"
            >
              <span>Shop Deals</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="hidden sm:block absolute inset-y-0 right-0 w-[56%] pointer-events-none">
            <img
              src="/assets/fashionhub/promo-rack.jpg"
              alt="Neutral button-down shirts arranged on a brass clothing rack"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#1e1a18] to-transparent" />
          </div>
        </div>

        {/* Light Service Promise Card */}
        <div className="relative overflow-hidden rounded-[16px] bg-[#f1e5d6] min-h-[124px] flex items-center justify-between">
          <div className="relative z-10 px-5 sm:px-7 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 flex-1 sm:pr-44">
            <div className="flex items-center gap-3">
              <Truck className="w-9 h-9 text-[#191716] shrink-0" strokeWidth={1.6} />
              <div>
                <p className="text-[15px] font-bold text-[#191716] leading-tight">Free Shipping</p>
                <p className="text-[12.5px] text-[#4d4339] mt-0.5">On orders above ₹999</p>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:border-l sm:border-[#d6c4ae] sm:pl-6">
              <ShieldCheck className="w-9 h-9 text-[#191716] shrink-0" strokeWidth={1.6} />
              <div>
                <p className="text-[15px] font-bold text-[#191716] leading-tight">Secure Payments</p>
                <p className="text-[12.5px] text-[#4d4339] mt-0.5">100% Safe &amp; Secure</p>
              </div>
            </div>
          </div>
          <div className="hidden sm:block absolute inset-y-0 right-0 w-[190px] pointer-events-none">
            <img
              src="/assets/fashionhub/promo-gift.jpg"
              alt="Champagne gift box tied with a black satin ribbon"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-left"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function NewsletterFooter() {
  const { showToast, setActivePage, openAuth } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.subscribeNewsletter(email.trim());
      showToast(res.message, 'success');
      setEmail('');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#191716] text-white mt-auto">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <Mail className="w-9 h-9 text-white shrink-0" strokeWidth={1.4} aria-hidden="true" />
            <div>
              <h2 className="text-[17px] font-bold leading-snug">Subscribe to our Newsletter</h2>
              <p className="text-[13px] text-stone-300">
                Get the latest fashion updates and exclusive offers.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubscribe}
            className="w-full lg:w-[460px] flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-0 bg-white rounded-[12px] sm:rounded-[10px] overflow-hidden p-1 sm:p-0.5"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for newsletter"
              className="flex-1 h-11 sm:h-10 px-4 text-base sm:text-[13.5px] text-[#191716] placeholder:text-stone-400 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-11 sm:h-10 px-6 rounded-[8px] bg-[#b98a4b] hover:bg-[#a67a3f] disabled:opacity-60 text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Joining...' : 'Subscribe'}
            </button>
          </form>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#facebook"
              onClick={(e) => {
                e.preventDefault();
                showToast('Follow @fashionhub on Facebook', 'info');
              }}
              aria-label="FashionHub on Facebook"
              className="w-9 h-9 rounded-full border border-stone-500/70 flex items-center justify-center text-white hover:border-[#b98a4b] hover:text-[#b98a4b] transition-colors text-xs font-bold"
            >
              f
            </a>
            <a
              href="#instagram"
              onClick={(e) => {
                e.preventDefault();
                showToast('Follow @fashionhub on Instagram', 'info');
              }}
              aria-label="FashionHub on Instagram"
              className="w-9 h-9 rounded-full border border-stone-500/70 flex items-center justify-center text-white hover:border-[#b98a4b] hover:text-[#b98a4b] transition-colors"
            >
              <Instagram className="w-4 h-4" />
            </a>
            <a
              href="#youtube"
              onClick={(e) => {
                e.preventDefault();
                showToast('Watch FashionHub lookbooks on YouTube', 'info');
              }}
              aria-label="FashionHub on YouTube"
              className="w-9 h-9 rounded-full border border-stone-500/70 flex items-center justify-center text-white hover:border-[#b98a4b] hover:text-[#b98a4b] transition-colors"
            >
              <Youtube className="w-4 h-4" />
            </a>
            <a
              href="#x"
              onClick={(e) => {
                e.preventDefault();
                showToast('Follow @fashionhub on X', 'info');
              }}
              aria-label="FashionHub on X"
              className="w-9 h-9 rounded-full border border-stone-500/70 flex items-center justify-center text-white hover:border-[#b98a4b] hover:text-[#b98a4b] transition-colors text-xs font-bold"
            >
              𝕏
            </a>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 text-[12px] text-stone-400">
          <p>© 2026 FashionHub. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => {
                setActivePage('about');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('contact');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('shipping');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Shipping &amp; Returns
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('terms');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Store Admin
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
