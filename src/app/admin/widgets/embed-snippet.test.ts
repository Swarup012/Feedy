import { afterEach, expect, it, vi } from 'vitest';
import vm from 'node:vm';
import nextConfig from '../../../../next.config';
import { buildWidgetEmbed } from './embed-snippet';

afterEach(() => vi.unstubAllEnvs());

it('generates a runnable embed on the current site despite an old public API URL', () => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://old.example.invalid');
  const origin = 'https://faddy.online';
  const html = buildWidgetEmbed(origin, 'public-test-key', '#123456');
  expect(html).toContain(`src="${origin}/widget.js"`);
  const init = vi.fn();
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  vm.runInNewContext(script, { FeedyWidget: { init } });
  expect(init).toHaveBeenCalledWith({
    apiKey: 'public-test-key', baseUrl: origin, color: '#123456',
  });
});

it('routes both widget assets to the backend while preserving API fallback', async () => {
  vi.stubEnv('BACKEND_URL', 'http://127.0.0.1:4399');
  const rewrites = await nextConfig.rewrites!();
  expect(rewrites).toMatchObject({
    beforeFiles: [], afterFiles: [],
    fallback: expect.arrayContaining([
      { source: '/widget.js', destination: 'http://127.0.0.1:4399/widget.js' },
      { source: '/widget.html', destination: 'http://127.0.0.1:4399/widget.html' },
      { source: '/api/:path*', destination: 'http://127.0.0.1:4399/api/:path*' },
    ]),
  });
});
