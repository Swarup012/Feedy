import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  boards: vi.fn(),
  items: vi.fn(),
  create: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({ useAuthContext: () => ({ user: { organization_role: 'admin' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/lib/api', () => ({ default: { get: h.apiGet, post: h.apiPost, put: h.apiPut } }));
vi.mock('@/services/boardService', () => ({ boardService: { getAllBoards: h.boards } }));
vi.mock('@/services/roadmapService', () => ({ roadmapService: {
  getAllRoadmapItems: h.items,
  createRoadmapItem: h.create,
} }));
vi.mock('@/components/UpgradeDialog', () => ({ UpgradeDialog: () => null }));

import AdminRoadmapPage from './page';

describe('admin roadmap item creation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.boards.mockResolvedValue({ data: { boards: [{ id: 'board1', slug: 'ideas', name: 'Ideas' }] } });
    h.apiGet.mockResolvedValue({ data: { data: { roadmaps: [{ id: 'roadmap1', name: 'Q1', is_default: true }] } } });
    h.items.mockResolvedValue({ data: { items: [] } });
  });

  it('creates the item in the selected roadmap', async () => {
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

  it('creates a private roadmap when the switch is enabled', async () => {
    h.apiPost.mockResolvedValue({ data: { data: { roadmap: { id: 'roadmap2' } } } });
    render(<AdminRoadmapPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'New roadmap' }));
    fireEvent.change(screen.getByLabelText('Roadmap Name *'), { target: { value: 'Internal plans' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Private roadmap' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Roadmap' }));
    await waitFor(() => expect(h.apiPost).toHaveBeenCalledWith('/api/roadmaps', {
      name: 'Internal plans', description: '', is_private: true,
    }));
  });

  it('loads and updates a roadmap privacy setting', async () => {
    h.apiGet.mockResolvedValue({ data: { data: { roadmaps: [{ id: 'roadmap1', name: 'Q1', is_default: true, is_private: true }] } } });
    h.apiPut.mockResolvedValue({ data: {} });
    render(<AdminRoadmapPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit roadmap' }));
    const privacySwitch = screen.getByRole('switch', { name: 'Private roadmap' });
    expect(privacySwitch.getAttribute('data-state')).toBe('checked');
    fireEvent.click(privacySwitch);
    fireEvent.click(screen.getByRole('button', { name: 'Update Roadmap' }));
    await waitFor(() => expect(h.apiPut).toHaveBeenCalledWith('/api/roadmaps/roadmap1', {
      name: 'Q1', description: '', is_private: false,
    }));
  });
});
