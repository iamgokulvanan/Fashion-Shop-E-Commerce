import React from 'react';
import {
  BadgePercent,
  Glasses,
  LayoutGrid,
  Shirt,
  ShoppingBag,
  Watch,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface CategoryChip {
  label: string;
  slug: string;
  offers?: boolean;
  icon: React.ReactNode;
}

function DressIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3l3 3 3-3" />
      <path d="M9 3L7 8l2 2-3 11h12l-3-11 2-2-2-5" />
      <path d="M9 10h6" />
    </svg>
  );
}

function KidsTeeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4a3 3 0 006 0" />
      <path d="M9 4L4 7.5l2 3.5 2-1.2V19a1 1 0 001 1h6a1 1 0 001-1V9.8l2 1.2 2-3.5L15 4" />
    </svg>
  );
}

function SneakerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 16.5V11l4.5-2.5L11 11.5l3-1.5 5 3.5c1.3.9 2 1.8 2 3v1a1 1 0 01-1 1H4a1 1 0 01-1-1z" />
      <path d="M3 15.5h18" />
      <path d="M12.5 11.2l1.2-1.2M14.8 12.6l1.2-1.2" />
    </svg>
  );
}

function HatIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 16c2.5 2 15.5 2 18 0" />
      <path d="M6 15.5L7.8 9.2A2 2 0 019.7 7.8h4.6a2 2 0 011.9 1.4L18 15.5" />
      <path d="M7.2 12.6h9.6" />
    </svg>
  );
}

export function CategoryStrip() {
  const { navigateToShop } = useStore();

  const items: CategoryChip[] = [
    { label: 'Men', slug: 'men', icon: <Shirt className="w-[23px] h-[23px]" strokeWidth={1.6} /> },
    { label: 'Women', slug: 'women', icon: <DressIcon /> },
    { label: 'Kids', slug: 'kids', icon: <KidsTeeIcon /> },
    { label: 'Shoes', slug: 'shoes', icon: <SneakerIcon /> },
    { label: 'Bags', slug: 'bags', icon: <ShoppingBag className="w-[22px] h-[22px]" strokeWidth={1.6} /> },
    { label: 'Watches', slug: 'watches', icon: <Watch className="w-[22px] h-[22px]" strokeWidth={1.6} /> },
    { label: 'Accessories', slug: 'accessories', icon: <Glasses className="w-[23px] h-[23px]" strokeWidth={1.6} /> },
    { label: 'Hats', slug: 'hats', icon: <HatIcon /> },
    { label: 'Offers', slug: 'all', offers: true, icon: <BadgePercent className="w-[23px] h-[23px]" strokeWidth={1.6} /> },
    { label: 'All Categories', slug: 'all', icon: <LayoutGrid className="w-[22px] h-[22px]" strokeWidth={1.6} /> },
  ];

  return (
    <section
      aria-label="Shop by category"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-1"
    >
      <div className="flex items-start justify-between gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => navigateToShop({ category: item.slug, offers: Boolean(item.offers) })}
            className="group snap-start flex flex-col items-center gap-1.5 min-w-[68px] sm:min-w-[74px] flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b98a4b] rounded-xl py-0.5"
          >
            <span className="w-[58px] h-[58px] sm:w-[62px] sm:h-[62px] rounded-full bg-[#f6f2ed] text-[#191716] flex items-center justify-center group-hover:bg-[#ece3d6] group-hover:-translate-y-0.5 transition-all duration-200">
              {item.icon}
            </span>
            <span className="text-[12.5px] font-medium text-[#2c2724] whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
