import localFont from 'next/font/local';

// Import only from the marketing layout: application routes never preload this.
export const bricolage = localFont({
  src: '../../assets/fonts/bricolagegrotesque/BricolageGrotesque-Variable.woff2',
  weight: '600 700',
  variable: '--font-bricolage',
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Arial',
  fallback: ['Arial', 'sans-serif'],
});
