import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { topicLabel, weekLabel } from './topics';
import Page from './page';
import { SentimentOverview, SentimentTopics } from './SentimentSummary';
import { SentimentTrend } from './SentimentTrend';
import type { Topic } from '@/services/sentimentService';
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
  it('renders counts, partial week and changes filters', async () => { mocks.overview.mockResolvedValueOnce({ ...overview, previous: { ...overview.previous, positive: 0 } }); render(<Page />); expect(await screen.findByText('55%')).toBeTruthy(); expect(screen.queryByText('vs previous period', { exact: false })).toBeNull();
    expect(screen.getByRole('list', { name: 'Sentiment breakdown' })).toBeTruthy(); expect(screen.getAllByText(/Week in progress/).length).toBeGreaterThan(0); fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'slack' } }); expect(mocks.replace).toHaveBeenCalledWith('?source=slack'); });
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
  it('labels sample mode, disables its filters, and keeps headline and trend totals consistent', async () => {
    mocks.query = 'fixture=1&range=4w&source=slack';
    render(<Page />);
    expect(await screen.findByText('412 feedback reports analyzed')).toBeTruthy();
    expect(screen.getByText(/Sample data\./)).toBeTruthy();
    expect((screen.getByLabelText('Date range') as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText('Source') as HTMLSelectElement).disabled).toBe(true);
    expect(mocks.overview).not.toHaveBeenCalled();
    expect(overview.weekly.reduce((sum, week) => sum + week.volume, 0)).toBe(overview.totals.reports_analyzed);
  });
});

const topic = (name: string, reports: number, negative: number, previous_reports = 10, previous_negative = 2): Topic => ({
  topic: name, reports, negative, previous_reports, previous_negative,
  positive: reports - negative, neutral: 0, mixed: 0,
});

describe('Mockup summaries and trend', () => {
  afterEach(cleanup);

  it('shows a green headline gain, a red decline, a grey tie, and hides comparisons below ten reports', () => {
    const { rerender } = render(<SentimentOverview overview={overview} topics={[]} />);
    expect(screen.getByText('▲ 7 pts').className).toContain('text-[#079455]');
    expect(screen.getByText('vs previous 8 weeks')).toBeTruthy();
    const previous = (positive: number, reports_analyzed: number) => ({ ...overview.previous, positive, reports_analyzed });
    rerender(<SentimentOverview overview={{ ...overview, range: { ...overview.range, weeks: 4 },
      previous: previous(6, 10) }} topics={[]} />);
    expect(screen.getByText('▼ 5 pts').className).toContain('text-[#d92d20]');
    expect(screen.getByText('vs previous 4 weeks')).toBeTruthy();
    rerender(<SentimentOverview overview={{ ...overview, previous: previous(227, 412) }} topics={[]} />);
    expect(screen.getByText('No change').className).toContain('text-[#6b6b66]');
    rerender(<SentimentOverview overview={{ ...overview, previous: previous(0, 9) }} topics={[]} />);
    expect(screen.queryByText(/pts|No change|vs previous/)).toBeNull();
    expect(screen.queryByText('227', { exact: true })).toBeNull();
    expect(screen.getByRole('img', { name: 'positive 55%, neutral 21%, mixed 11%, negative 13%' })).toBeTruthy();
  });

  it('colors negative share increases red and decreases green, with dashes for ties or either small period', () => {
    render(<SentimentTopics weeks={8} topics={[
      topic('onboarding', 5, 2, 5, 1),
      topic('feedback', 5, 1, 5, 2),
      topic('billing', 5, 1, 5, 1),
      topic('widgets', 4, 4, 5, 0),
      topic('roadmap', 5, 5, 4, 0),
    ]} />);
    expect(screen.getByText('▲ 20 pts').className).toContain('text-[#d92d20]');
    expect(screen.getByText('▼ 20 pts').className).toContain('text-[#079455]');
    expect(screen.getAllByText('–')).toHaveLength(3);
    expect(screen.getByRole('columnheader', { name: 'Negative' })).toBeTruthy();
    expect(screen.getAllByRole('img', { name: /positive .*negative/ })).toHaveLength(5);
  });

  it('ranks only qualifying frustration topics by negative count and renders two, one, or none', () => {
    const first = topic('billing', 20, 4);
    const second = topic('integrations', 10, 2);
    const third = topic('analytics', 5, 1);
    const tooSmall = topic('feedback', 4, 4);
    const tooLow = topic('roadmap', 100, 19);
    const { rerender } = render(<SentimentOverview overview={overview} topics={[third, tooLow, second, tooSmall, first]} />);
    const sentence = () => screen.queryByText(/Frustration is concentrated/);
    expect(sentence()?.textContent).toBe('Frustration is concentrated in Billing and Integrations.');
    rerender(<SentimentOverview overview={overview} topics={[tooSmall, first, tooLow]} />);
    expect(sentence()?.textContent).toBe('Frustration is concentrated in Billing.');
    rerender(<SentimentOverview overview={overview} topics={[tooLow, tooSmall]} />);
    expect(sentence()).toBeNull();
  });

  it('breaks both lines at a zero-volume week and dashes the segment into the current week', () => {
    const weeks = overview.weekly.slice(0, 4).map((week, index) => index === 1
      ? { ...week, positive: 0, neutral: 0, mixed: 0, negative: 0, volume: 0 }
      : { ...week, partial: index === 3 });
    const { container } = render(<SentimentTrend weeks={weeks} />);
    const segments = Array.from(container.querySelectorAll('line[data-series]'));
    expect(segments).toHaveLength(2);
    for (const segment of segments) {
      expect(segment.getAttribute('data-to-week')).toBe(weeks[3].week_start);
      expect(segment.getAttribute('stroke-dasharray')).toBe('5 4');
    }
    expect(screen.getByText('* Week in progress')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Weekly sentiment reports' })).toBeTruthy();
  });
});
