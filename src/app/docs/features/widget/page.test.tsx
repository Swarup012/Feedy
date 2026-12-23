import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WidgetDocsPage from './page';
import WidgetManagementPage from '../../../admin/widgets/page';

vi.mock('@/lib/api', () => ({
  default: { get: vi.fn(async (url: string) => ({ data: {
    success: true, data: url === '/api/admin/widgets' ? { widgets: [] } : { boards: [] },
  } })) },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {} unobserve() {} disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('makes the guide available from Widgets without a GitHub link', async () => {
  render(<WidgetManagementPage />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'No widgets yet' })).toBeTruthy());
  expect(screen.getByRole('link', { name: 'Widget setup guide' }).getAttribute('href'))
    .toBe('/docs/features/widget');
});

it('renders installation, all language examples and a downloadable local app', () => {
  render(<WidgetDocsPage />);
  for (const heading of ['What you need', 'Quick start', 'Sign users on your server', 'Identify users', 'Options and methods', 'Strict and non-strict mode', 'Troubleshooting', 'Security and secret rotation']) {
    expect(screen.getByRole('heading', { name: new RegExp('^' + heading) })).toBeTruthy();
  }
  for (const title of ['Node.js / Express', 'Next.js', 'Python', 'PHP']) {
    expect(screen.getByRole('heading', { name: new RegExp('^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeTruthy();
  }
  const download = screen.getByRole('link', { name: 'Download the Node example app' });
  expect(download.getAttribute('href')).toBe('/examples/widget-node.zip');
  expect(download.hasAttribute('download')).toBe(true);
});

it('copies the embed placeholders without including a signing secret', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  render(<WidgetDocsPage />);
  fireEvent.click(screen.getAllByRole('button', { name: /Copy/ })[0]);
  await waitFor(() => expect(writeText).toHaveBeenCalled());
  const copied = writeText.mock.calls[0][0];
  expect(copied).toContain('YOUR_PUBLIC_WIDGET_KEY');
  expect(copied).toContain('baseUrl:');
  expect(copied).not.toContain('WIDGET_SECRET');
});
