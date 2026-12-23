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
              className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Message</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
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
