'use strict';

// Pure color math utilities for swatch-fan (zero dependencies).
const SwatchColor = (() => {
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function normalizeHex(raw) {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{3}$/.test(cleaned)) {
      return '#' + cleaned.split('').map(c => c + c).join('');
    }
    if (/^[0-9A-F]{6}$/.test(cleaned)) {
      return '#' + cleaned;
    }
    return null;
  }

  function hexToRgb(hex) {
    const valid = normalizeHex(hex);
    if (!valid) return null;
    const n = parseInt(valid.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const toByte = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return ('#' + toByte(r) + toByte(g) + toByte(b)).toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const delta = max - min;
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (delta !== 0) {
      s = delta / (1 - Math.abs(2 * l - 1));
      if (max === rn) h = ((gn - bn) / delta) % 6;
      else if (max === gn) h = (bn - rn) / delta + 2;
      else h = (rn - gn) / delta + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    return {
      h: h % 360,
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  // Device-independent naive sRGB-to-CMYK approximation (honestly labeled as approximate).
  function rgbToCmyk(r, g, b) {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;
    const k = 1 - Math.max(rn, gn, bn);
    if (k >= 0.9999) return { c: 0, m: 0, y: 0, k: 100 };
    const inv = 1 - k;
    return {
      c: Math.round(((1 - rn - k) / inv) * 100),
      m: Math.round(((1 - gn - k) / inv) * 100),
      y: Math.round(((1 - bn - k) / inv) * 100),
      k: Math.round(k * 100)
    };
  }

  function channelLuminance(c) {
    const s = clamp(c, 0, 255) / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function luminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    return 0.2126 * channelLuminance(rgb.r) +
      0.7152 * channelLuminance(rgb.g) +
      0.0722 * channelLuminance(rgb.b);
  }

  function contrastRatio(hexA, hexB) {
    const l1 = luminance(hexA);
    const l2 = luminance(hexB);
    const light = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (light + 0.05) / (dark + 0.05);
  }

  function wcagGrade(ratio) {
    if (ratio >= 7) return { code: 'AAA', pass: true };
    if (ratio >= 4.5) return { code: 'AA', pass: true };
    if (ratio >= 3) return { code: 'AA-L', pass: true };
    return { code: 'LOW', pass: false };
  }

  function inkFor(hex) {
    const white = contrastRatio(hex, '#FFFFFF');
    const dark = contrastRatio(hex, '#1A1C1A');
    return dark >= white ? '#1A1C1A' : '#FFFFFF';
  }

  // Approximate CIE Lab (D65) for perceptually friendlier nearest-swatch matching.
  function rgbToLab(r, g, b) {
    const lr = channelLuminance(r);
    const lg = channelLuminance(g);
    const lb = channelLuminance(b);
    const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
    const y = (0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb);
    const z = (0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);
    return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }

  function deltaE(hexA, hexB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    if (!a || !b) return Infinity;
    const la = rgbToLab(a.r, a.g, a.b);
    const lb = rgbToLab(b.r, b.g, b.b);
    const dl = la.l - lb.l;
    const da = la.a - lb.a;
    const db = la.b - lb.b;
    return Math.sqrt(dl * dl + da * da + db * db);
  }

  function nearestSwatches(hex, swatches, limit = 3) {
    const norm = normalizeHex(hex);
    if (!norm || !Array.isArray(swatches)) return [];
    return swatches
      .map(swatch => ({ swatch, distance: deltaE(norm, swatch.hex) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, limit);
  }

  function formatReadouts(hex) {
    const norm = normalizeHex(hex) || '#808080';
    const rgb = hexToRgb(norm);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
    const onWhite = contrastRatio(norm, '#FFFFFF');
    const onBlack = contrastRatio(norm, '#1A1C1A');
    return {
      hex: norm,
      rgb,
      hsl,
      cmyk,
      hexText: norm,
      rgbText: `${rgb.r}, ${rgb.g}, ${rgb.b}`,
      hslText: `${hsl.h}°, ${hsl.s}%, ${hsl.l}%`,
      cmykText: `${cmyk.c}, ${cmyk.m}, ${cmyk.y}, ${cmyk.k}`,
      onWhite,
      onWhiteGrade: wcagGrade(onWhite),
      onBlack,
      onBlackGrade: wcagGrade(onBlack),
      ink: inkFor(norm)
    };
  }

  return {
    normalizeHex,
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    rgbToCmyk,
    luminance,
    contrastRatio,
    wcagGrade,
    inkFor,
    deltaE,
    nearestSwatches,
    formatReadouts
  };
})();

if (typeof module !== 'undefined') module.exports = SwatchColor;
