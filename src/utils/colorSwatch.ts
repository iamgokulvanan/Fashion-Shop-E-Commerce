export interface ColorSwatchStyle {
  hex: string;
  filter: string;
  overlayColor: string | null;
  overlayOpacity: number;
  blendMode: 'color' | 'multiply' | 'soft-light';
}

const COLOR_MAP: Record<string, { hex: string; blend?: 'color' | 'multiply' | 'soft-light'; opacity?: number; filter?: string }> = {
  'charcoal black': { hex: '#232224', blend: 'multiply', opacity: 0.25, filter: 'contrast(1.06) brightness(0.92)' },
  black: { hex: '#1c1b1d', blend: 'multiply', opacity: 0.28, filter: 'contrast(1.06) brightness(0.9)' },
  'matte black': { hex: '#201f22', blend: 'multiply', opacity: 0.25, filter: 'contrast(1.05)' },
  'obsidian black': { hex: '#19181b', blend: 'multiply', opacity: 0.28, filter: 'contrast(1.06) brightness(0.92)' },
  midnight: { hex: '#1e293b', blend: 'color', opacity: 0.72, filter: 'brightness(0.88) contrast(1.08)' },
  navy: { hex: '#1d3557', blend: 'color', opacity: 0.78, filter: 'brightness(0.94) contrast(1.05)' },
  'sky blue': { hex: '#5b9bd5', blend: 'color', opacity: 0.7, filter: 'brightness(1.08) saturate(1.1)' },
  sand: { hex: '#d6be9c', blend: 'color', opacity: 0.65, filter: 'brightness(1.12) saturate(0.92)' },
  'warm sand': { hex: '#d4b48c', blend: 'color', opacity: 0.62, filter: 'brightness(1.1) saturate(0.95)' },
  camel: { hex: '#b58454', blend: 'color', opacity: 0.7, filter: 'brightness(1.02) saturate(1.08)' },
  khaki: { hex: '#a69870', blend: 'color', opacity: 0.68, filter: 'brightness(1.05)' },
  taupe: { hex: '#9e8e7e', blend: 'color', opacity: 0.62, filter: 'brightness(1.04)' },
  stone: { hex: '#b5afa6', blend: 'color', opacity: 0.58, filter: 'brightness(1.08) saturate(0.75)' },
  ivory: { hex: '#f2ece1', blend: 'soft-light', opacity: 0.55, filter: 'brightness(1.18) saturate(0.55) contrast(0.95)' },
  'triple white': { hex: '#f6f6f4', blend: 'soft-light', opacity: 0.5, filter: 'brightness(1.14) saturate(0.5)' },
  'chalk white': { hex: '#eeece6', blend: 'soft-light', opacity: 0.45, filter: 'brightness(1.12) saturate(0.6)' },
  'white / taupe': { hex: '#e5ddd2', blend: 'color', opacity: 0.25, filter: 'none' },
  olive: { hex: '#556b2f', blend: 'color', opacity: 0.78, filter: 'brightness(0.98) saturate(1.15)' },
  sage: { hex: '#7e9a7e', blend: 'color', opacity: 0.68, filter: 'brightness(1.08) saturate(0.95)' },
  'pine green': { hex: '#1e523a', blend: 'color', opacity: 0.75, filter: 'brightness(0.94) saturate(1.12)' },
  emerald: { hex: '#0f6a4c', blend: 'color', opacity: 0.78, filter: 'brightness(0.96) saturate(1.18)' },
  burgundy: { hex: '#6e1d2f', blend: 'color', opacity: 0.8, filter: 'brightness(0.92) contrast(1.06)' },
  terracotta: { hex: '#c0603e', blend: 'color', opacity: 0.76, filter: 'brightness(1.02) saturate(1.15)' },
  'dusty rose': { hex: '#c4878c', blend: 'color', opacity: 0.72, filter: 'brightness(1.08) saturate(1.0)' },
  champagne: { hex: '#dfc9a6', blend: 'color', opacity: 0.62, filter: 'brightness(1.12) saturate(0.95)' },
  'champagne / black': { hex: '#d8c098', blend: 'color', opacity: 0.3, filter: 'none' },
  oatmeal: { hex: '#ddd2c1', blend: 'color', opacity: 0.55, filter: 'brightness(1.1) saturate(0.8)' },
  espresso: { hex: '#4a3225', blend: 'color', opacity: 0.76, filter: 'brightness(0.88) contrast(1.06)' },
  cognac: { hex: '#9a4f25', blend: 'color', opacity: 0.74, filter: 'brightness(0.98) saturate(1.15)' },
  tortoise: { hex: '#6b4226', blend: 'color', opacity: 0.68, filter: 'brightness(0.98)' },
  graphite: { hex: '#4b4e53', blend: 'color', opacity: 0.65, filter: 'contrast(1.05)' },
  'heather grey': { hex: '#9ca3af', blend: 'color', opacity: 0.6, filter: 'saturate(0.35) brightness(1.06)' },
  'cloud grey': { hex: '#c5cbd3', blend: 'color', opacity: 0.55, filter: 'saturate(0.3) brightness(1.1)' },
  charcoal: { hex: '#3d3b3e', blend: 'multiply', opacity: 0.25, filter: 'contrast(1.05) brightness(0.95)' },
};

export function getColorHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  return COLOR_MAP[key]?.hex || '#8b7355';
}

export function getColorVisualEffect(
  selectedColor: string,
  defaultColor?: string
): ColorSwatchStyle {
  const normalizedSelected = selectedColor.trim().toLowerCase();
  const normalizedDefault = (defaultColor || '').trim().toLowerCase();
  const entry = COLOR_MAP[normalizedSelected];

  // Keep the untouched original studio photo for the product's primary color
  if (!selectedColor || normalizedSelected === normalizedDefault) {
    return {
      hex: entry?.hex || '#8b7355',
      filter: 'none',
      overlayColor: null,
      overlayOpacity: 0,
      blendMode: 'color',
    };
  }

  return {
    hex: entry?.hex || '#8b7355',
    filter: entry?.filter || 'saturate(1.05)',
    overlayColor: entry?.hex || '#8b7355',
    overlayOpacity: entry?.opacity ?? 0.62,
    blendMode: entry?.blend || 'color',
  };
}
