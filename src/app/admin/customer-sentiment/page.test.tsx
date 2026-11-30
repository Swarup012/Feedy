import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { topicLabel, weekLabel } from './topics';
import Page from './page';
import { overview, status, topics } from './fixture';

const mocks = vi.hoisted(() => ({ role: 'owner', access: true, loading: false, query: '', replace: vi.fn(), status: vi.fn(), overview: vi.fn(), topics: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace, push: vi.fn() }), useSearchParams: () => new URLSearchParams(mocks.query) }));
vi.mock('@/context/OrganizationContext', () => ({ useOrganization: () => ({ organization: { id: 'org' }, organizationRole: mocks.role }) }));
vi.mock('@/components/ProFeatureGate', () => ({ useFeatureAccess: () => ({ loading: mocks.loading, hasAccess: mocks.access }), ProFeatureGate: ({ children }: { children: React.ReactNode }) => mocks.access ? children : <div>Locked</div>, LockedFeatureBlock: () => <div>Locked</div> }));
vi.mock('@/services/sentimentService', () => ({ sentimentService: { status: mocks.status, overview: mocks.overview, topics: mocks.topics } }));

describe('Customer sentiment', () => {
  beforeEach(() => { mocks.role = 'owner'; mocks.access = true; mocks.loading = false; mocks.query = ''; mocks.replace.mockReset(); mocks.status.mockReset().mockResolvedValue(status); mocks.overview.mockReset().mockResolvedValue(overview); mocks.topics.mockReset().mockResolvedValue(topics); });
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
  it('shows loading while organization loads and never requests on a locked plan', () => { mocks.loading = true; const view = render(<Page />); expect(screen.getByRole('status')).toBeTruthy(); view.unmount(); mocks.loading = false; mocks.access = false; render(<Page />); expect(screen.getByText('Locked')).toBeTruthy(); expect(mocks.status).not.toHaveBeenCalled(); });
  it('shows inactive and empty states', async () => { mocks.status.mockResolvedValueOnce({ ...status, enabled: false }); const view = render(<Page />); expect(await screen.findByText('Customer Sentiment isn’t active for this workspace yet')).toBeTruthy(); view.unmount(); mocks.overview.mockResolvedValueOnce({ ...overview, totals: { ...overview.totals, reports_analyzed: 0 } }); render(<Page />); expect(await screen.findByText('Reports appear as customers share feedback through Faddy and Slack')).toBeTruthy(); });
  it('retries failed requests', async () => { mocks.status.mockRejectedValueOnce(new Error('error')); render(<Page />); fireEvent.click(await screen.findByText('Retry')); expect(await screen.findByText('55%')).toBeTruthy(); });
  it('renders counts, partial week and changes filters', async () => { mocks.overview.mockResolvedValueOnce({ ...overview, previous: { ...overview.previous, positive: 0 } }); render(<Page />); expect(await screen.findByText('55%')).toBeTruthy(); expect(screen.getByText('— vs previous period')).toBeTruthy(); expect(screen.getAllByText(/Week in progress/).length).toBeGreaterThan(0); fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'slack' } }); expect(mocks.replace).toHaveBeenCalledWith('?source=slack'); });
  it('uses URL filters and handles an access denial', async () => { mocks.query = 'range=4w&source=direct'; mocks.overview.mockRejectedValueOnce({ response: { status: 403 } }); render(<Page />); expect(await screen.findByText('You don’t have access to Customer Sentiment.')).toBeTruthy(); expect(mocks.overview).toHaveBeenCalledWith({ range: '4w', source: 'direct' }); });
  it('ignores fixture in production', async () => { vi.stubEnv('NODE_ENV', 'production'); mocks.query = 'fixture=1'; render(<Page />); await waitFor(() => expect(mocks.status).toHaveBeenCalled()); });
  it('formats dates in UTC and labels topics', () => { expect(weekLabel('2026-11-09')).toBe('Nov 9'); expect(topicLabel('support_docs')).toBe('Support & documentation'); expect(topicLabel('new_feature')).toBe('New feature'); });
});
