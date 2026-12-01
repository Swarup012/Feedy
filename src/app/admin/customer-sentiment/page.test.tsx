import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { topicLabel, weekLabel } from './topics';
import Page from './page';
import { overview, status, topics } from './fixture';

const mocks = vi.hoisted(() => ({ role: 'owner', access: true, loading: false, query: '', replace: vi.fn(), refresh: vi.fn(), refreshStatus: vi.fn(), status: vi.fn(), overview: vi.fn(), topics: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace, push: vi.fn() }), useSearchParams: () => new URLSearchParams(mocks.query) }));
vi.mock('@/context/OrganizationContext', () => ({ useOrganization: () => ({ organization: { id: 'org' }, organizationRole: mocks.role }) }));
vi.mock('@/components/ProFeatureGate', () => ({ useFeatureAccess: () => ({ loading: mocks.loading, hasAccess: mocks.access }), ProFeatureGate: ({ children }: { children: React.ReactNode }) => mocks.access ? children : <div>Locked</div>, LockedFeatureBlock: () => <div>Locked</div> }));
vi.mock('@/services/sentimentService', () => ({ sentimentService: { refresh: mocks.refresh, refreshStatus: mocks.refreshStatus, status: mocks.status, overview: mocks.overview, topics: mocks.topics } }));

describe('Customer sentiment', () => {
  beforeEach(() => { mocks.role = 'owner'; mocks.access = true; mocks.loading = false; mocks.query = ''; mocks.replace.mockReset(); mocks.refresh.mockReset(); mocks.refreshStatus.mockReset().mockResolvedValue({ state: 'idle', secondsLeft: 0, lastRunAt: null }); mocks.status.mockReset().mockResolvedValue(status); mocks.overview.mockReset().mockResolvedValue(overview); mocks.topics.mockReset().mockResolvedValue(topics); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });
  it('shows loading while organization loads and never requests on a locked plan', () => { mocks.loading = true; const view = render(<Page />); expect(screen.getByRole('status')).toBeTruthy(); view.unmount(); mocks.loading = false; mocks.access = false; render(<Page />); expect(screen.getByText('Locked')).toBeTruthy(); expect(mocks.status).not.toHaveBeenCalled(); });
  it('shows inactive and empty states', async () => { mocks.status.mockResolvedValueOnce({ ...status, enabled: false }); const view = render(<Page />); expect(await screen.findByText('Customer Sentiment isn’t active for this workspace yet')).toBeTruthy(); view.unmount(); mocks.overview.mockResolvedValueOnce({ ...overview, totals: { ...overview.totals, reports_analyzed: 0 } }); render(<Page />); expect(await screen.findByText('Reports appear as customers share feedback through Faddy and Slack')).toBeTruthy(); });
  it('retries failed requests', async () => { mocks.status.mockRejectedValueOnce(new Error('error')); render(<Page />); fireEvent.click(await screen.findByText('Retry')); expect(await screen.findByText('55%')).toBeTruthy(); });
  it('renders counts, partial week and changes filters', async () => { mocks.overview.mockResolvedValueOnce({ ...overview, previous: { ...overview.previous, positive: 0 } }); render(<Page />); expect(await screen.findByText('55%')).toBeTruthy(); expect(screen.getByText('— vs previous period')).toBeTruthy(); expect(screen.getAllByText(/Week in progress/).length).toBeGreaterThan(0); fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'slack' } }); expect(mocks.replace).toHaveBeenCalledWith('?source=slack'); });
  it('uses URL filters and handles an access denial', async () => { mocks.query = 'range=4w&source=direct'; mocks.overview.mockRejectedValueOnce({ response: { status: 403 } }); render(<Page />); expect(await screen.findByText('You don’t have access to Customer Sentiment.')).toBeTruthy(); expect(mocks.overview).toHaveBeenCalledWith({ range: '4w', source: 'direct' }); });
  it('ignores fixture in production', async () => { vi.stubEnv('NODE_ENV', 'production'); mocks.query = 'fixture=1'; render(<Page />); await waitFor(() => expect(mocks.status).toHaveBeenCalled()); });
  it('formats dates in UTC and labels topics', () => { expect(weekLabel('2026-11-09')).toBe('Nov 9'); expect(topicLabel('support_docs')).toBe('Support & documentation'); expect(topicLabel('new_feature')).toBe('New feature'); });
  it('refreshes, polls completion and reloads the dashboard', async () => {
    mocks.refresh.mockResolvedValue({ state: 'queued', secondsLeft: 1800, lastRunAt: null });
    render(<Page />);
    const button = await screen.findByRole('button', { name: 'Refresh' });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    vi.useFakeTimers();
    await act(async () => { fireEvent.click(button); });
    expect((screen.getByRole('button', { name: 'Refreshing…' }) as HTMLButtonElement).disabled).toBe(true);
    mocks.refreshStatus.mockResolvedValue({ state: 'cooldown', secondsLeft: 1796, lastRunAt: '2026-12-01T00:00:00Z' });
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect((screen.getByRole('button', { name: 'Available again in 30 min' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Last updated/)).toBeTruthy();
    expect(mocks.overview).toHaveBeenCalledTimes(2);
  });

  it('hides refresh for members and shows generic failed status for admins', async () => {
    mocks.role = 'member';
    const view = render(<Page />);
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(mocks.refreshStatus).not.toHaveBeenCalled();
    view.unmount();
    mocks.role = 'admin';
    mocks.refreshStatus.mockResolvedValue({ state: 'failed', secondsLeft: 0, lastRunAt: null });
    render(<Page />);
    expect((await screen.findByRole('alert')).textContent).toBe('Sentiment refresh failed.');
  });
});
