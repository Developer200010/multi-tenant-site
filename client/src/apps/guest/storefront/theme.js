// Storefront branding: the owner's accent colour replaces the Domia brand tokens inside the storefront,
// so every bg-brand / text-brand / ring-brand utility picks it up automatically.
const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (rgb) => `#${rgb.map((c) => clamp(c).toString(16).padStart(2, '0')).join('')}`;
const mix = (rgb, target, amount) => rgb.map((c, i) => c + (target[i] - c) * amount);

export const DEFAULT_ACCENT = '#0f4c5c';

export function accentVars(hex) {
  const rgb = hexToRgb(hex) || hexToRgb(DEFAULT_ACCENT);
  return {
    '--color-brand': toHex(rgb),
    '--color-brand-dark': toHex(mix(rgb, [0, 0, 0], 0.3)),
    '--color-brand-light': toHex(mix(rgb, [255, 255, 255], 0.9)),
  };
}

// Preset swatches offered in the owner's storefront editor
export const ACCENT_PRESETS = ['#0f4c5c', '#1d4ed8', '#7c3aed', '#be185d', '#b45309', '#15803d', '#0e7490', '#1d2327'];

export const initialsOf = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
