import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageLimitCounter } from './MessageLimitCounter';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api', () => ({ default: { get } }));

describe('MessageLimitCounter', () => {
  beforeEach(() => get.mockReset());

  it.each([
    [3, 10, '30%'],
    [50, 100, '50%'],
    [240, 300, '80%'],
  ])('shows circular usage for %i of %i messages', async (used, limit, percent) => {
    get.mockResolvedValue({ data: { success: true, data: { used, limit, remaining: limit - used } } });
    render(<MessageLimitCounter orgId="org-1" />);

    const indicator = await screen.findByRole('button', {
      name: `${used} of ${limit} AI chat messages used this month; ${limit - used} remaining`,
    });
    expect(indicator.textContent).toBe(percent);
    expect(indicator.querySelector('circle[stroke-dasharray]')?.getAttribute('stroke-dasharray')).toBe(`${Number.parseInt(percent)} 100`);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('refreshes after a saved message', async () => {
    get.mockResolvedValueOnce({ data: { success: true, data: { used: 9, limit: 10, remaining: 1 } } });
    get.mockResolvedValueOnce({ data: { success: true, data: { used: 10, limit: 10, remaining: 0 } } });
    const { rerender } = render(<MessageLimitCounter orgId="org-1" refreshKey={0} />);
    await screen.findByRole('button', { name: /9 of 10 AI chat messages/ });
    rerender(<MessageLimitCounter orgId="org-1" refreshKey={1} />);
    await screen.findByRole('button', { name: /10 of 10 AI chat messages/ });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });
});
