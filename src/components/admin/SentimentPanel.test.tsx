import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SentimentPanel } from './SentimentPanel';
import type { Overview } from '@/services/sentimentService';

const mocks = vi.hoisted(() => ({
  status: vi.fn(), overview: vi.fn(),
  orgId: 'org-a' as string | undefined, role: 'admin', planLoading: false, hasAccess: true,
}));
vi.mock('@/services/sentimentService', () => ({ sentimentService: { status: mocks.status, overview: mocks.overview } }));
vi.mock('@/context/OrganizationContext', () => ({
  useOrganization: () => ({ organization: mocks.orgId ? { id: mocks.orgId } : null, organizationRole: mocks.role }),
}));
vi.mock('@/components/ProFeatureGate', () => ({ useFeatureAccess: () => ({ loading: mocks.planLoading, hasAccess: mocks.hasAccess }) }));

const overview: Overview = {
  range: { from: '2026-10-19T00:00:00Z', to: '2026-12-14T00:00:00Z', weeks: 8, partial_current_week: true },
  totals: { reports_analyzed: 200, positive: 103, neutral: 39, mixed: 20, negative: 38 },
  percentages: { positive: 52, neutral: 19, mixed: 10, negative: 19 },
  previous: { reports_analyzed: 0, positive: 0, neutral: 0, mixed: 0, negative: 0 }, weekly: [],
};

beforeEach(() => {
  mocks.status.mockReset().mockResolvedValue({ enabled: true });
  mocks.overview.mockReset().mockResolvedValue(overview);
  mocks.orgId = 'org-a'; mocks.role = 'admin'; mocks.planLoading = false; mocks.hasAccess = true;
});

describe('SentimentPanel', () => {
  it('uses existing overview percentages, real count, its own period and matching report link', async () => {
    render(<SentimentPanel />);
    expect(await screen.findByText('200 feedback reports analyzed')).toBeTruthy();
    expect(screen.getByText('Last 8 weeks · All sources')).toBeTruthy();
    expect(screen.getByText('Oct 19, 2026 – Dec 14, 2026 · UTC')).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('positive 52%, neutral 19%, mixed 10%, negative 19%');
    expect(screen.getByText('52%')).toBeTruthy(); // Server rounding is preserved, not recalculated from counts.
    expect(screen.getByRole('list', { name: 'Sentiment breakdown' }).children).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'View customer sentiment →' }).getAttribute('href')).toBe('/admin/customer-sentiment?range=8w&source=all');
    expect(mocks.status).toHaveBeenCalledTimes(1);
    expect(mocks.overview).toHaveBeenCalledExactlyOnceWith({ range: '8w', source: 'all' });
  });

  it('keeps loading separate from a measured empty result', () => {
    mocks.status.mockReturnValue(new Promise(() => {}));
    render(<SentimentPanel />);
    expect(screen.getByRole('status', { name: 'Loading customer sentiment' })).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText(/No feedback reports analyzed/)).toBeNull();
    expect(mocks.overview).not.toHaveBeenCalled();
  });

  it.each(['owner', 'admin'])('allows the existing %s role', async role => {
    mocks.role = role;
    render(<SentimentPanel />);
    await screen.findByText('200 feedback reports analyzed');
    expect(mocks.overview).toHaveBeenCalledTimes(1);
  });

  it.each(['member', ''])('never requests or displays restricted sentiment for role %s', role => {
    mocks.role = role;
    render(<SentimentPanel />);
    expect(screen.getByText('You don’t have access to Customer Sentiment.')).toBeTruthy();
    expect(mocks.status).not.toHaveBeenCalled();
    expect(mocks.overview).not.toHaveBeenCalled();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('waits for plan and organization data, and does not request on an ineligible plan', () => {
    mocks.planLoading = true;
    const { rerender } = render(<SentimentPanel />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(mocks.status).not.toHaveBeenCalled();
    mocks.planLoading = false; mocks.orgId = undefined;
    rerender(<SentimentPanel />);
    expect(mocks.status).not.toHaveBeenCalled();
    mocks.orgId = 'org-a'; mocks.hasAccess = false;
    rerender(<SentimentPanel />);
    expect(screen.getByText('Customer sentiment is a Pro feature.')).toBeTruthy();
    expect(mocks.status).not.toHaveBeenCalled();
    expect(mocks.overview).not.toHaveBeenCalled();
  });

  it('does not request the overview when sentiment is disabled', async () => {
    mocks.status.mockResolvedValue({ enabled: false });
    render(<SentimentPanel />);
    await screen.findByText('Customer Sentiment isn’t active for this workspace yet.');
    expect(mocks.overview).not.toHaveBeenCalled();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('only shows the empty state for confirmed zero analyzed reports', async () => {
    mocks.overview.mockResolvedValue({ ...overview, totals: { reports_analyzed: 0 }, percentages: { positive: 0, neutral: 0, mixed: 0, negative: 0 } });
    render(<SentimentPanel />);
    await screen.findByText(/No feedback reports analyzed in this period/);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.getByText('Last 8 weeks · All sources')).toBeTruthy();
  });

  it.each([null, {}, { ...overview, totals: {} }, { ...overview, percentages: {} }])('does not turn missing aggregates into zeros: %j', async value => {
    mocks.overview.mockResolvedValue(value);
    render(<SentimentPanel />);
    await screen.findByRole('alert');
    expect(screen.queryByText(/No feedback reports analyzed/)).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('retries a failed request without claiming an empty result', async () => {
    mocks.overview.mockRejectedValueOnce(new Error('unavailable'));
    render(<SentimentPanel />);
    await screen.findByRole('alert');
    expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('200 feedback reports analyzed');
    expect(mocks.overview).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['PLAN_UPGRADE_REQUIRED', 'Customer sentiment is a Pro feature.'],
    ['SUBSCRIPTION_INACTIVE', 'Customer sentiment is a Pro feature.'],
    ['FORBIDDEN', 'You don’t have access to Customer Sentiment.'],
  ])('honors server-side 403 %s', async (code, text) => {
    mocks.status.mockRejectedValue({ response: { status: 403, data: { code } } });
    render(<SentimentPanel />);
    await screen.findByText(text);
    expect(screen.queryByRole('img')).toBeNull();
    expect(mocks.overview).not.toHaveBeenCalled();
  });

  it('hides old workspace data immediately and ignores late responses after switching', async () => {
    let finishOld!: (value: Overview) => void;
    mocks.overview.mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }));
    const { rerender } = render(<SentimentPanel />);
    await waitFor(() => expect(mocks.overview).toHaveBeenCalledTimes(1));
    mocks.orgId = 'org-b';
    mocks.overview.mockResolvedValue({ ...overview, totals: { ...overview.totals, reports_analyzed: 77 } });
    rerender(<SentimentPanel />);
    expect(screen.queryByRole('img')).toBeNull();
    await screen.findByText('77 feedback reports analyzed');
    await act(async () => { finishOld(overview); });
    expect(screen.queryByText('200 feedback reports analyzed')).toBeNull();
    expect(screen.getByText('77 feedback reports analyzed')).toBeTruthy();
    mocks.orgId = 'org-c';
    mocks.status.mockReturnValue(new Promise(() => {}));
    rerender(<SentimentPanel />);
    expect(screen.queryByText('77 feedback reports analyzed')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
  });
});
