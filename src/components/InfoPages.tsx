import React, { useState } from 'react';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function AboutView() {
  const { navigateToShop } = useStore();
  return (
    <main className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full space-y-10">
      <div className="bg-[#f4e9dc] rounded-[20px] p-8 sm:p-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-4">
          <p className="text-xs font-semibold text-[#9c7138]">Our Story</p>
          <h1 className="font-display text-[36px] sm:text-[42px] font-bold text-[#191716] leading-tight">
            Thoughtful silhouettes built for everyday wear
          </h1>
          <p className="text-[15px] text-[#3d342b] leading-relaxed">
            FashionHub brings together modern menswear, tailored womenswear, durable kids apparel,
            and minimalist accessories at honest direct-to-consumer pricing.
          </p>
          <button
            type="button"
            onClick={() => navigateToShop({ category: 'all' })}
            className="inline-flex items-center gap-2 bg-[#191716] text-white text-sm font-semibold px-6 py-2.5 rounded-full"
          >
            <span>Explore the Collection</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="rounded-[16px] overflow-hidden aspect-[4/3]">
          <img
            src="/assets/fashionhub/promo-rack.jpg"
            alt="Curated FashionHub neutral apparel on brass rack"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {[
          {
            title: '01. Honest Materials',
            body: 'Combed cotton twills, brushed organic fleece, and supple vegan leather built to hold their shape season after season.',
          },
          {
            title: '02. Transparent Pricing',
            body: 'Every price is verified server-side at checkout with zero surprise fees and free shipping on orders above ₹999.',
          },
          {
            title: '03. Secure Checkout',
            body: 'Protected by encrypted authentication, HMAC-verified Razorpay payments, and simple 7-day order cancellation before dispatch.',
          },
        ].map((item) => (
          <div key={item.title} className="p-6 rounded-[14px] border border-stone-200 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#191716]">{item.title}</h2>
            <p className="text-sm text-stone-600 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </main>
  );
}

export function ContactView() {
  const { showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('Thanks for reaching out! Our studio team will reply within 1 business day.');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <main className="max-w-[980px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-start">
        <div className="space-y-5">
          <p className="text-xs font-semibold text-[#9c7138]">Customer Care</p>
          <h1 className="font-display text-[36px] font-bold text-[#191716] leading-tight">
            We’re here to help
          </h1>
          <p className="text-[15px] text-stone-600 leading-relaxed">
            Questions about sizing, order status, or styling recommendations? Send us a note and
            we’ll get right back to you.
          </p>
          <div className="space-y-3 pt-2 text-sm text-stone-700">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#b98a4b]" />
              <span>care@fashionhub.store</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#b98a4b]" />
              <span>+91 80 4120 8890</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[#b98a4b]" />
              <span>14 Indiranagar 100 Feet Rd, Bengaluru</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[18px] p-6 space-y-4"
        >
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Full Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Message</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            />
          </div>
          <button
            type="submit"
            className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] text-white text-sm font-semibold transition-colors"
          >
            Send Message
          </button>
        </form>
      </div>
    </main>
  );
}

function PolicyShell({
  eyebrow,
  title,
  sections,
}: {
  eyebrow: string;
  title: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <main className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full space-y-8">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-semibold text-[#9c7138]">{eyebrow}</p>
        <h1 className="font-display text-[34px] sm:text-[40px] font-bold text-[#191716] mt-1">
          {title}
        </h1>
        <p className="text-xs text-stone-500 mt-2">Last updated: December 2026</p>
      </div>
      <div className="space-y-6">
        {sections.map((s) => (
          <section key={s.heading} className="space-y-2">
            <h2 className="font-display text-xl font-bold text-[#191716]">{s.heading}</h2>
            <p className="text-[14.5px] leading-relaxed text-stone-600">{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}

export function PrivacyView() {
  return (
    <PolicyShell
      eyebrow="Legal"
      title="Privacy Policy"
      sections={[
        {
          heading: '1. Information We Collect',
          body: 'We collect your name, email address, phone number, and delivery addresses strictly to process orders, provide customer support, and secure your FashionHub account.',
        },
        {
          heading: '2. Password & Payment Security',
          body: 'Passwords are encrypted with bcrypt before storage. Online payments are handled by Razorpay with server-side HMAC SHA-256 signature verification. We never store card numbers or CVV codes.',
        },
        {
          heading: '3. Cookies & Session Management',
          body: 'FashionHub uses secure HTTP-only authentication cookies and session tokens solely to keep you signed in and synchronize your shopping bag and wishlist.',
        },
        {
          heading: '4. Your Rights',
          body: 'You may update your profile details, saved addresses, or request account deletion anytime by contacting care@fashionhub.store.',
        },
      ]}
    />
  );
}

export function TermsView() {
  return (
    <PolicyShell
      eyebrow="Legal"
      title="Terms & Conditions"
      sections={[
        {
          heading: '1. Orders & Pricing',
          body: 'All product prices, coupon discounts, and shipping fees are verified authoritatively on the FashionHub server when an order is created.',
        },
        {
          heading: '2. Coupons & Promotions',
          body: 'Promotional codes are subject to minimum order thresholds, expiry dates, and per-customer usage limits. Coupons cannot be combined unless explicitly stated.',
        },
        {
          heading: '3. Customer Reviews',
          body: 'Only verified purchasers may submit a review for a product. Duplicate reviews for the same product are prevented automatically to keep feedback authentic.',
        },
        {
          heading: '4. Account Responsibility',
          body: 'Please keep your sign-in credentials confidential. FashionHub reserves the right to suspend accounts involved in fraudulent activity.',
        },
      ]}
    />
  );
}

export function ShippingView() {
  return (
    <PolicyShell
      eyebrow="Support"
      title="Shipping & Returns"
      sections={[
        {
          heading: '1. Shipping Charges & Delivery',
          body: 'Orders above ₹999 qualify for free standard shipping across India. Orders under ₹999 carry a flat ₹99 delivery fee. Most orders dispatch within 1–2 business days and arrive in 3–6 business days.',
        },
        {
          heading: '2. Order Tracking',
          body: 'Track every stage of your order (Pending → Confirmed → Processing → Shipped → Out for Delivery → Delivered) from Account → Orders.',
        },
        {
          heading: '3. Cancellations & Refunds',
          body: 'Orders can be cancelled before they ship or go out for delivery. Cancelled orders immediately restore inventory, and paid orders are marked for refund.',
        },
      ]}
    />
  );
}

export function NotFoundView() {
  const { setActivePage, navigateToShop } = useStore();
  return (
    <main className="max-w-lg mx-auto px-4 py-20 text-center space-y-4 flex-1">
      <p className="font-display text-6xl font-bold text-[#b98a4b]">404</p>
      <h1 className="font-display text-2xl font-bold text-[#191716]">Page not found</h1>
      <p className="text-sm text-stone-600">
        The page you’re looking for may have moved or no longer exists.
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => setActivePage('home')}
          className="px-6 py-2.5 rounded-full bg-[#191716] text-white text-sm font-semibold"
        >
          Back Home
        </button>
        <button
          type="button"
          onClick={() => navigateToShop({ category: 'all' })}
          className="px-6 py-2.5 rounded-full border border-stone-300 text-[#191716] text-sm font-semibold"
        >
          Browse Shop
        </button>
      </div>
    </main>
  );
}
