import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  apiGet: vi.fn(),
  boards: vi.fn(),
  items: vi.fn(),
  create: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({ useAuthContext: () => ({ user: { organization_role: 'admin' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/lib/api', () => ({ default: { get: h.apiGet, post: vi.fn() } }));
vi.mock('@/services/boardService', () => ({ boardService: { getAllBoards: h.boards } }));
vi.mock('@/services/roadmapService', () => ({ roadmapService: {
  getAllRoadmapItems: h.items,
  createRoadmapItem: h.create,
} }));
vi.mock('@/components/UpgradeDialog', () => ({ UpgradeDialog: () => null }));

import AdminRoadmapPage from './page';

describe('admin roadmap item creation', () => {
  it('creates the item in the selected roadmap', async () => {
    h.boards.mockResolvedValue({ data: { boards: [{ id: 'board1', slug: 'ideas', name: 'Ideas' }] } });
    h.apiGet.mockResolvedValue({ data: { data: { roadmaps: [{ id: 'roadmap1', name: 'Q1', is_default: true }] } } });
    h.items.mockResolvedValue({ data: { items: [] } });
    h.create.mockResolvedValue({ data: { item: { id: 'item1' } } });
    render(<AdminRoadmapPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create item' }));
    fireEvent.change(screen.getByPlaceholderText('E.g., Dark Mode Support'), { target: { value: 'Export CSV' } });
    fireEvent.change(screen.getByPlaceholderText('Describe what this roadmap item is about...'), { target: { value: 'Allow downloads' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Item' }));
    await waitFor(() => expect(h.create).toHaveBeenCalledWith('ideas', expect.objectContaining({
      title: 'Export CSV', roadmap_id: 'roadmap1',
    })));
  });
});
