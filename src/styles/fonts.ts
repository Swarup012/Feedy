import localFont from 'next/font/local';

// Full character maps, local assets, and metric-adjusted fallback; no runtime CDN.
export const geist = localFont({
  src: [
    { path: '../assets/fonts/geist/Geist-Variable.woff2', weight: '100 900', style: 'normal' },
    { path: '../assets/fonts/geist/Geist-Italic-Variable.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-geist',
  display: 'swap',
  adjustFontFallback: 'Arial',
  fallback: ['Arial', 'sans-serif'],
});
