import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), toast: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api', () => ({ default: { get: h.get, post: h.post } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/context/CustomHostContext', () => ({ useIsCustomHost: () => false }));
vi.mock('@/components/roadmap/RoadmapStats', () => ({ default: () => null }));
vi.mock('@/components/roadmap/RoadmapFilters', () => ({ default: () => null }));
vi.mock('@/components/LoadingAnimation', () => ({ LoadingAnimation: () => null }));

import RoadmapIndexPage from './page';

describe('public roadmap', () => {
  it('displays published roadmap items from the roadmap item API', async () => {
    h.get.mockResolvedValue({ data: { data: { items: [{
      id: 'roadmap-item-1', title: 'Export CSV', description: 'Download data',
      status: 'planned', priority: 'medium', progress: 0, is_public: true,
      board_id: 'board', vote_count: 2, comment_count: 0,
    }] } } });
    render(<RoadmapIndexPage />);
    await waitFor(() => expect(h.get).toHaveBeenCalledWith('/api/public/roadmap/items', expect.any(Object)));
    expect(await screen.findByText('Export CSV')).toBeTruthy();
    expect(screen.getByText('Download data')).toBeTruthy();
  });
});
