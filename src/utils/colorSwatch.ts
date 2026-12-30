import type { Product } from '../types';

const COLOR_HEX_MAP: Record<string, string> = {
  'charcoal black': '#232224',
  black: '#1c1b1d',
  'matte black': '#201f22',
  'obsidian black': '#19181b',
  midnight: '#1a2744',
  navy: '#223b66',
  'sky blue': '#5e97c9',
  sand: '#c9ae8a',
  'warm sand': '#d4b48c',
  camel: '#b58454',
  khaki: '#a69870',
  taupe: '#917f70',
  stone: '#b5afa6',
  ivory: '#e9e1d4',
  'triple white': '#f4f4f1',
  'chalk white': '#eeece6',
  'white / taupe': '#e5ddd2',
  olive: '#556839',
  sage: '#7e9a7e',
  'pine green': '#1e523a',
  emerald: '#146348',
  burgundy: '#6e1f30',
  terracotta: '#b85f40',
  'dusty rose': '#b6727c',
  champagne: '#cbb08c',
  'champagne / black': '#d8c098',
  oatmeal: '#ddd2c1',
  espresso: '#4a3225',
  cognac: '#8c4a27',
  tortoise: '#6b4226',
  graphite: '#4b4e53',
  'heather grey': '#8f969e',
  'cloud grey': '#c5cbd3',
  charcoal: '#3d3b3e',
};

// Real high-resolution garment-only color variant photos (background & skin remain untouched)
const BASE_COLOR_VARIANTS: Record<string, Record<string, string>> = {
  '/assets/fashionhub/prod-mens-shirt.jpg': {
    'charcoal black': '/assets/fashionhub/prod-mens-shirt.jpg',
    black: '/assets/fashionhub/prod-mens-shirt.jpg',
    sand: '/assets/fashionhub/prod-mens-shirt-sand.jpg',
    'warm sand': '/assets/fashionhub/prod-mens-shirt-sand.jpg',
    olive: '/assets/fashionhub/prod-mens-shirt-olive.jpg',
    navy: '/assets/fashionhub/prod-mens-shirt-navy.jpg',
    burgundy: '/assets/fashionhub/prod-mens-shirt-burgundy.jpg',
    'sky blue': '/assets/fashionhub/prod-mens-shirt-skyblue.jpg',
    ivory: '/assets/fashionhub/prod-mens-shirt-sand.jpg',
  },
  '/assets/fashionhub/prod-womens-dress.jpg': {
    burgundy: '/assets/fashionhub/prod-womens-dress.jpg',
    ivory: '/assets/fashionhub/prod-womens-dress-ivory.jpg',
    midnight: '/assets/fashionhub/prod-womens-dress-midnight.jpg',
    navy: '/assets/fashionhub/prod-womens-dress-navy.jpg',
    emerald: '/assets/fashionhub/prod-womens-dress-emerald.jpg',
    'dusty rose': '/assets/fashionhub/prod-womens-dress-rose.jpg',
    olive: '/assets/fashionhub/prod-womens-dress-olive.jpg',
    sand: '/assets/fashionhub/prod-womens-dress-ivory.jpg',
    champagne: '/assets/fashionhub/prod-womens-dress-ivory.jpg',
  },
  '/assets/fashionhub/prod-kids-hoodie.jpg': {
    'pine green': '/assets/fashionhub/prod-kids-hoodie.jpg',
    navy: '/assets/fashionhub/prod-kids-hoodie-navy.jpg',
    'heather grey': '/assets/fashionhub/prod-kids-hoodie-grey.jpg',
    terracotta: '/assets/fashionhub/prod-kids-hoodie-terracotta.jpg',
    burgundy: '/assets/fashionhub/prod-kids-hoodie-burgundy.jpg',
  },
  '/assets/fashionhub/prod-handbag.jpg': {
    'obsidian black': '/assets/fashionhub/prod-handbag.jpg',
    black: '/assets/fashionhub/prod-handbag.jpg',
    cognac: '/assets/fashionhub/prod-handbag-cognac.jpg',
    taupe: '/assets/fashionhub/prod-handbag-taupe.jpg',
    burgundy: '/assets/fashionhub/prod-handbag-burgundy.jpg',
  },
  '/assets/fashionhub/prod-sneakers.jpg': {
    'white / taupe': '/assets/fashionhub/prod-sneakers.jpg',
    'triple white': '/assets/fashionhub/prod-sneakers-white.jpg',
    'chalk white': '/assets/fashionhub/prod-sneakers-white.jpg',
  },
  '/assets/fashionhub/prod-smartwatch.jpg': {
    graphite: '/assets/fashionhub/prod-smartwatch.jpg',
    champagne: '/assets/fashionhub/prod-smartwatch-champagne.jpg',
    sand: '/assets/fashionhub/prod-smartwatch-sand.jpg',
    navy: '/assets/fashionhub/prod-smartwatch-navy.jpg',
  },
};

export function getColorHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  return COLOR_HEX_MAP[key] || '#8b7355';
}

export function resolveProductColorImage(
  product: Pick<Product, 'images' | 'colors'>,
  selectedColor: string
): string {
  const baseImage = product.images[0] || '';
  if (!baseImage || !selectedColor) return baseImage;
  const variants = BASE_COLOR_VARIANTS[baseImage];
  if (!variants) return baseImage;
  const key = selectedColor.trim().toLowerCase();
  return variants[key] || baseImage;
}

export function hasRealColorVariant(
  product: Pick<Product, 'images' | 'colors'>,
  color: string
): boolean {
  const baseImage = product.images[0] || '';
  const variants = BASE_COLOR_VARIANTS[baseImage];
  if (!variants) return false;
  return Boolean(variants[color.trim().toLowerCase()]);
}
