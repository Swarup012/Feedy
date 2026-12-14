import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import config from '../../tailwind.config';

const root = path.resolve(__dirname, '../..');
const read = (name: string) => readFileSync(path.join(root, name), 'utf8');

describe('centralized typography integration', () => {
  it('builds semantic roles and legacy font aliases with installed Tailwind 3', async () => {
    const raw = 'type-hero type-marketing-section type-page-title type-section-title type-body type-caption type-nav type-button font-sans font-body font-headline font-switzer font-mono font-code text-page-title';
    const result = await postcss([tailwind({ ...config, content: [{ raw }] })]).process(
      `${read('src/styles/typography.css')}\n@tailwind utilities;`, { from: undefined },
    );
    const rules = postcss.parse(result.css);
    for (const utility of ['font-sans', 'font-body', 'font-headline', 'font-switzer']) {
      const found: string[] = [];
      rules.walkRules(`.${utility}`, rule => { rule.walkDecls('font-family', d => { found.push(d.value); }); });
      expect(found, utility).toEqual(['var(--font-sans)']);
    }
    for (const utility of ['font-code', 'font-mono']) {
      const found: string[] = [];
      rules.walkRules(`.${utility}`, rule => { rule.walkDecls('font-family', d => { found.push(d.value); }); });
      expect(found, utility).toEqual(['var(--font-mono)']);
    }
    expect(result.css).toContain('.type-page-title');
    expect(result.css).toContain('font-size: var(--font-size-page-title)');
    expect(result.css).toContain('line-height: var(--line-height-hero)');
  });

  it('keeps font downloads native/local and the marketing face out of the root loader', () => {
    const layout = read('src/app/layout.tsx');
    expect(layout).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
    expect(layout).toContain('geist.variable');
    expect(read('src/styles/fonts.ts')).not.toContain('Bricolage');
    expect(read('src/app/(marketing)/fonts.ts')).toContain('preload: false');
    expect(read('src/app/(marketing)/layout.tsx')).toContain('data-typography="marketing"');
    expect(read('src/styles/typography.css')).not.toMatch(/!important/);
  });

  it('ships valid WOFF2 assets and the original license for both families', () => {
    for (const family of ['geist', 'bricolagegrotesque']) {
      const folder = path.join(root, 'src/assets/fonts', family);
      expect(readFileSync(path.join(folder, 'OFL.txt'), 'utf8')).toContain('SIL OPEN FONT LICENSE');
      const files = readdirSync(folder).filter(file => file.endsWith('.woff2'));
      expect(files.length).toBeGreaterThan(0);
      for (const file of files) {
        expect(readFileSync(path.join(folder, file)).subarray(0, 4).toString()).toBe('wOF2');
      }
    }
  });
});
