# Design: Feedy (Faddy)

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: owner statement hero (landing); feature pages each take their own shape (see .hallmark/log.json)
- Theme: brand (kept: Faddy cobalt, Bricolage Grotesque + Geist Sans, read from src/app/globals.css)
- Axes: cool-paper/grotesk/brand-blue · posture: Restrained, one declared accent band per page where the theme's `--color-band-field` carries it

## Tokens
`src/app/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(98.6% 0.005 250);  --color-paper-2: oklch(96.2% 0.008 252);  --color-paper-3: oklch(93% 0.011 252);
  --color-ink: oklch(21% 0.028 262);  --color-ink-2: oklch(36% 0.022 260);  --color-muted: oklch(50% 0.018 258);  --color-rule: oklch(90% 0.009 252);
  --color-accent: oklch(56% 0.206 263);  --color-accent-ink: oklch(98.6% 0.005 250);  --color-focus: oklch(56% 0.206 263);
  --font-display: var(--font-sans); /* Bricolage in marketing scope */
  --font-body: var(--font-sans); --font-outlier: var(--font-mono);
  --radius-card: 8px;  --radius-pill: 999px;  --rule-hair: 1px;  --shadow-card: 0 1px 2px oklch(21% 0.028 262 / 0.06);
}
```
The spacing scale, the type scale, the easings and the durations are the scaffold's and live in `tokens.css`. Dark mode re-derives on `html.dark`.

## Controls
- Primary: accent fill (`--color-accent`), `--color-accent-ink` text · `--radius-input` · 48px height
- Secondary: outlined (`--color-rule-2`), ink text · same radius and height
- One filled primary per page; nav actions quieter than the hero's.

## Motion
- Character: still; modern-minimal keeps reveals off; the only motion is control state (color, 1px lift) at `--dur-micro`/`--dur-short`. Everything ends at once under reduced motion.

## Chrome
- Nav: floating pill (shared `marketing-chrome.tsx`, kept). Footer: `LandingFooter` (kept). Feature pages own the space between.

## Exports
`tokens.css` in this project (CSS custom properties). Tailwind, DTCG or shadcn blocks are added here on request, per export-formats.md.

## Centralized typography

`src/styles/typography.css` is the single source of truth for typography families, weights, sizes, leading and tracking. Color and spacing remain in the existing token files. Tailwind **v3** consumes these CSS custom properties through `theme.extend` in `tailwind.config.ts`; do not use Tailwind v4 `@theme` syntax.

| Role / shared class | Face | Size | Weight / leading |
| --- | --- | --- | --- |
| Marketing hero / `type-hero` | Bricolage Grotesque | fluid 2.5–4.5rem | 700 / 1.08, tracking −0.035em |
| Marketing section / `type-marketing-section` | Bricolage Grotesque | fluid 1.875–3rem | 600 / 1.15 |
| Page title / `type-page-title` | Geist Sans | fluid 1.75–2rem | 600 / 1.25 |
| Section title / `type-section-title` | Geist Sans | fluid 1.125–1.25rem | 600 / 1.25 |
| Body / `type-body` | Geist Sans | 1rem (compact token 0.875rem) | 400 / 1.5 |
| Navigation / `type-nav` | Geist Sans | 0.875rem | 500 / 1.25 |
| Button / `type-button` | Geist Sans | 0.875rem | 500 / 1.25 |
| Secondary / `type-caption` | Geist Sans | 0.8125rem | 400 / 1.5 |
| Code / `font-mono`, `font-code` | System monospace | context-dependent | existing code size |

Apply classes to the appropriate native element; heading level follows document hierarchy, not visual size. Utility classes such as `text-page-title`, `text-hero`, `font-sans` and `font-display` also expose the tokens. Control heights, padding, table dimensions and sidebar layout stay in their existing components. Explicit compact sizes remain where raising them would change established layout. The rotating landing hero keeps its existing smaller responsive clamp (`--font-size-hero-rotating`) because its segments cannot break mid-phrase. App `--text-*` compatibility values are scoped to `.admin-shell`, avoiding global route-to-route leakage. New components should use semantic roles directly rather than add more aliases.

### Fonts and loading

Geist upright and italic variable WOFF2 files are loaded once by `src/styles/fonts.ts` through the root layout, with `font-display: swap` and Next's metric-adjusted Arial fallback. The marketing layout alone imports its Bricolage loader (`preload: false`) and supplies the scoped display family. Only marketing h1/h2 and explicitly chosen display styles use it; marketing buttons, navigation and mock UI remain Geist. No runtime Google Fonts requests are needed. Technical text retains a centralized system monospace stack; adding a third downloadable family is unnecessary.

All glyphs supplied by the upstream fonts are retained (no Latin-only text subsetting). System fallback handles scripts outside the fonts' coverage; do not claim those scripts are drawn in Geist/Bricolage. Upright and italic Geist weights 100–900 support existing UI usage. Bricolage retains weights 600–700 and optical sizing with width fixed at 100. Font provenance, conversion details and hashes are in `src/assets/fonts/SOURCES.md`; each family's SIL OFL license is retained beside it. Existing unused Switzer assets are left in place but are no longer loaded.

`font-body`, `font-headline` and `font-switzer` are compatibility aliases to Geist, not permission to add a new family. `--font-body` aliases sans and `--font-outlier` aliases mono. Customer branding overrides remain owned by the organization theme; never reset their inline styles, colors or logo configuration as part of typography work. Light/dark colors are independent of typography.

### Verification

Run `npm run test`, `npm run typecheck`, `npm run lint` and `npm run build`. Baseline failures must be reported, never suppressed. In an isolated local browser with synthetic data and external requests blocked, inspect the rendered font (DevTools platform fonts, not only computed font-family), font requests, overflow, wrapping and mobile/desktop layouts on landing, both dashboards, Customer Sentiment, Smart Flow, feedback boards, Users, Settings and auth. Check focus, 200% zoom, light/dark, diacritics and fallback scripts. Bricolage must not download on a fresh app-route visit; code must remain monospace.

Native loading reference: [Next.js font API](https://nextjs.org/docs/app/api-reference/components/font).
