import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import {
  buildBriefingCaption,
  highSeverityCountLabel,
  approvalRateLabel,
  formatGeneratedAt,
} from './ExpertView';

// ExpertView pulls in the axios client → Supabase client at import time.
const { apiGet, push, context } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  push: vi.fn(),
  context: { organization: null as { weekly_briefing: { summary: string; range: string; generated_at: string } } | null },
}));
vi.mock('@/lib/api', () => ({ default: { get: apiGet } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/context/OrganizationContext', () => ({
  useOrganization: () => context,
}));
// The Revenue panel fetches on its own (covered by revenue-panel.test);
// mocked out here so expert-stats tests see exactly their own calls.
vi.mock('@/components/admin/SentimentPanel', () => ({
  SentimentPanel: () => <section><h2>Customer sentiment</h2></section>,
}));
vi.mock('@/components/admin/RevenuePanel', () => ({
  RevenuePanel: () => null,
}));

import { ExpertView } from './ExpertView';

describe('highSeverityCountLabel', () => {
  it('renders "5+" once the API cap of 5 is reached', () => {
    expect(highSeverityCountLabel(5)).toBe('5+');
    expect(highSeverityCountLabel(7)).toBe('5+');
  });

  it('renders the exact count below the cap', () => {
    expect(highSeverityCountLabel(0)).toBe('0');
    expect(highSeverityCountLabel(4)).toBe('4');
  });
});

describe('approvalRateLabel', () => {
  it('renders an em dash when there are no decisions yet', () => {
    expect(approvalRateLabel(null)).toBe('n/a');
  });

  it('renders the percentage otherwise', () => {
    expect(approvalRateLabel(100)).toBe('100%');
    expect(approvalRateLabel(0)).toBe('0%');
  });
});

describe('formatGeneratedAt', () => {
  it('formats in UTC, never local time', () => {
    expect(formatGeneratedAt('2026-10-14T09:00:00.000Z')).toBe('Oct 14, 09:00 UTC');
  });

  it('returns null for missing or invalid input', () => {
    expect(formatGeneratedAt(undefined)).toBeNull();
    expect(formatGeneratedAt(null)).toBeNull();
    expect(formatGeneratedAt('not-a-date')).toBeNull();
  });
});

describe('buildBriefingCaption', () => {
  it('joins range and generated parts', () => {
    expect(buildBriefingCaption('7d', '2026-10-14T09:00:00.000Z')).toBe(
      'Last 7 days, updated daily, Generated Oct 14, 09:00 UTC'
    );
  });

  it('omits the range part when the briefing range is missing or not 7d', () => {
    expect(buildBriefingCaption(undefined, '2026-10-14T09:00:00.000Z')).toBe(
      'Generated Oct 14, 09:00 UTC'
    );
    expect(buildBriefingCaption('30d', '2026-10-14T09:00:00.000Z')).toBe(
      'Generated Oct 14, 09:00 UTC'
    );
  });

  it('omits the generated part when generated_at is missing', () => {
    expect(buildBriefingCaption('7d', undefined)).toBe('Last 7 days, updated daily');
    expect(buildBriefingCaption('7d', null)).toBe('Last 7 days, updated daily');
  });

  it('returns an empty caption when both parts are missing', () => {
    expect(buildBriefingCaption(undefined, undefined)).toBe('');
    expect(buildBriefingCaption('30d', 'not-a-date')).toBe('');
  });
});

const ZERO_STATS = {
  range: '30d',
  topSeverePosts: [],
  classificationTrends: [],
  autopilot: {
    ingested: 0,
    approved: 0,
    rejected: 0,
    pending: 0,
    approvalRate: null,
    byPlatform: {},
    byStatus: {},
  },
  customersToWatch: [],
  cached: false,
};

describe('controlled mode (range owned by the page header)', () => {
  it('hides the internal pills toolbar so the header owns range selection', async () => {
    apiGet.mockReset();
    apiGet.mockResolvedValueOnce({ data: { data: ZERO_STATS } });
    render(<ExpertView range="7d" onRangeChange={vi.fn()} />);

    await screen.findByText('You’re all caught up');
    expect(screen.queryByRole('button', { name: '7d' })).toBeNull();
    expect(apiGet).toHaveBeenCalledTimes(1);
    expect(apiGet.mock.calls[0][1].params.range).toBe('7d');
  });
});

describe('stats === null (request failed, nothing loaded)', () => {
  it('shows neutral "Couldn\'t load" states instead of good-news states', async () => {
    apiGet.mockReset();
    apiGet.mockRejectedValueOnce(new Error('network down'));
    render(<ExpertView />);

    await screen.findByText(/Stats failed to refresh/);

    // 4 summary cards: "—" value + "Couldn't load" sub
    expect(screen.getAllByText('n/a')).toHaveLength(4);
    expect(screen.getAllByText("Couldn't load")).toHaveLength(4);
    // 2 panels (Needs attention, Customers to watch)
    expect(screen.getAllByText("Couldn't load data")).toHaveLength(2);

    expect(screen.queryByText('You’re all caught up')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    expect(screen.queryByText('No customers to watch')).toBeNull();
  });

  it('keeps good-news states when stats loaded successfully with zeros', async () => {
    apiGet.mockReset();
    apiGet.mockResolvedValueOnce({ data: { data: ZERO_STATS } });
    render(<ExpertView />);

    await screen.findByText('You’re all caught up');
    expect(screen.getByText('Queue is clear')).toBeTruthy();
    expect(screen.getByText('No customers to watch')).toBeTruthy();
    expect(screen.queryByText("Couldn't load")).toBeNull();
    expect(screen.queryByText("Couldn't load data")).toBeNull();
    expect(screen.queryByText(/Showing the last known data/)).toBeNull();
  });
});


describe('dashboard presentation', () => {
  beforeEach(() => {
    apiGet.mockReset();
    push.mockReset();
    context.organization = null;
  });

  it('keeps pending reviews actionable without claiming everything is caught up', async () => {
    apiGet.mockResolvedValue({ data: { ...ZERO_STATS, autopilot: { ...ZERO_STATS.autopilot, pending: 3 } } });
    render(<ExpertView range="30d" />);
    await screen.findByText('No high-severity posts');
    expect(screen.queryByText('You’re all caught up')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    fireEvent.click(within(screen.getByRole('region', { name: 'Needs attention' })).getByRole('button', { name: /Review queue/ }));
    expect(push).toHaveBeenCalledWith('/admin/autopilot');
    expect(apiGet).toHaveBeenCalledExactlyOnceWith('/api/dashboard/expert-stats', { params: { range: '30d' } });
  });

  it('distinguishes missing fields from measured zeros', async () => {
    apiGet.mockResolvedValue({ data: { range: '30d' } });
    render(<ExpertView range="30d" />);
    await screen.findByText('High-severity data unavailable');
    expect(screen.getAllByText('n/a')).toHaveLength(4);
    expect(screen.getByText('Customer data unavailable')).toBeTruthy();
    expect(screen.queryByText('Nothing urgent')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    expect(screen.queryByText('You’re all caught up')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Review queue/ }));
    expect(push).toHaveBeenCalledWith('/admin/autopilot');
  });

  it('preserves values, all rows, ordering, engagement and existing destinations', async () => {
    const customers = Array.from({ length: 5 }, (_, i) => ({
      userId: `u${i}`, userName: `Customer ${i} with a complete long name`,
      postTitle: `Post ${i} with its complete long title`, severity: i === 0 ? null : 'high',
      upvotes: i + 1, comment_count: 2,
    }));
    const posts = customers.map((c, i) => ({ ...c, id: `p${i}`, title: c.postTitle, severity: 'high' }));
    apiGet.mockResolvedValue({ data: { ...ZERO_STATS, customersToWatch: customers, topSeverePosts: posts,
      autopilot: { ...ZERO_STATS.autopilot, ingested: 91, approved: 7, rejected: 3, pending: 4, approvalRate: 70 },
    } });
    render(<ExpertView range="90d" />);
    await screen.findByText('5+');
    expect(screen.getByText('91')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
    expect(screen.getAllByText('7 approved · 3 rejected')).toHaveLength(2);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(within(table).getAllByRole('button').map(b => b.textContent)).toEqual(customers.map(c => `C${c.userName.split(' ')[1]}${c.userName}`));
    expect(within(table).getByText('–')).toBeTruthy();
    expect(within(table).getByText('Post 4 with its complete long title')).toBeTruthy();
    fireEvent.click(within(table).getAllByRole('button')[0]);
    expect(push).toHaveBeenCalledWith('/admin/users');
    fireEvent.click(within(screen.getByRole('region', { name: 'Needs attention' })).getAllByRole('button')[1]);
    expect(push).toHaveBeenCalledWith('/admin/feedback?post=p0');
    fireEvent.click(screen.getByRole('button', { name: 'View all feedback' }));
    expect(push).toHaveBeenCalledWith('/admin/feedback');
    expect(apiGet).toHaveBeenCalledExactlyOnceWith('/api/dashboard/expert-stats', { params: { range: '90d' } });
  });

  it('keeps the complete briefing and its own period when expanding or collapsing', async () => {
    const summary = 'Original generated briefing. '.repeat(40);
    context.organization = { weekly_briefing: { summary, range: '7d', generated_at: '2026-10-14T09:00:00.000Z' } };
    apiGet.mockResolvedValue({ data: ZERO_STATS });
    const { container } = render(<ExpertView range="90d" />);
    const toggle = await screen.findByRole('button', { name: 'Show more' });
    expect(container.querySelector('#briefing-text')?.textContent).toBe(summary);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('#briefing-text')?.textContent).toBe(summary);
    expect(screen.getByText('Last 7 days, updated daily, Generated Oct 14, 09:00 UTC')).toBeTruthy();
    expect(Array.from(container.querySelectorAll('.dash__columns > section h2')).map(el => el.textContent)).toEqual(['Needs attention', 'AI briefing', 'Customers to watch', 'Customer sentiment']);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(apiGet).toHaveBeenCalledTimes(1);
  });

  it('does not show success states during a refresh or after a failed refresh', async () => {
    apiGet.mockResolvedValueOnce({ data: ZERO_STATS });
    const { rerender } = render(<ExpertView range="30d" />);
    await screen.findByText('You’re all caught up');
    let rejectRefresh!: (error: Error) => void;
    apiGet.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectRefresh = reject; }));
    rerender(<ExpertView range="7d" />);
    await screen.findByText('Last known attention data');
    expect(screen.queryByText('Nothing urgent')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    rejectRefresh(new Error('refresh failed'));
    await screen.findByRole('alert');
    expect(screen.queryByText('You’re all caught up')).toBeNull();
    expect(screen.queryByText('Nothing urgent')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    expect(apiGet).toHaveBeenCalledTimes(2);
  });

  it('shows placeholders without claiming success while initially loading', () => {
    apiGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<ExpertView range="30d" />);
    expect(container.querySelector('.metrics [class*="animate-pulse"]')).toBeTruthy();
    expect(screen.queryByText('Nothing urgent')).toBeNull();
    expect(screen.queryByText('Queue is clear')).toBeNull();
    expect(screen.queryByText('You’re all caught up')).toBeNull();
  });
});
