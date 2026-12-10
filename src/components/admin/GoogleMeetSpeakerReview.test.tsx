import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GoogleMeetSpeakerReview } from './GoogleMeetSpeakerReview';

const mock = vi.hoisted(() => ({
  getSpeakerMapping: vi.fn(),
  setSpeakerMapping: vi.fn(),
}));
vi.mock('@/services/googleMeetService', () => ({ googleMeetService: mock }));

afterEach(() => { cleanup(); vi.resetAllMocks(); });
const customer = { id: 'tracked-a', display_name: 'Customer', email: 'customer@example.test' };
const props = { orgId: 'org-a', suggestionId: 'draft', trackedUsers: [customer], approvalUser: '' };

it('keeps an anonymous speaker manual-only with no mapping controls or lookup', () => {
  render(<GoogleMeetSpeakerReview {...props} status="pending" speaker={{
    google_user_id: null, display_name: 'Do not use this display name', verification: 'anonymous',
  }} />);
  expect(screen.getByText('Unknown speaker · Manual review')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Confirm customer' })).toBeNull();
  expect(mock.getSpeakerMapping).not.toHaveBeenCalled();
});

it('lets an admin confirm a Google-ID speaker against a tracked user', async () => {
  mock.getSpeakerMapping.mockResolvedValueOnce({ mapping: null, classification: null, tracked_user: null })
    .mockResolvedValueOnce({ mapping: { kind: 'customer' }, classification: 'customer', tracked_user: customer });
  mock.setSpeakerMapping.mockResolvedValue(undefined);
  render(<GoogleMeetSpeakerReview {...props} status="pending" onApproveAs={vi.fn()} speaker={{
    google_user_id: 'users/200', display_name: 'Same name', verification: 'unverified_customer',
  }} />);
  expect(screen.getByText('Same name · Unverified customer')).toBeTruthy();
  fireEvent.change(await screen.findByRole('combobox', { name: 'Tracked user' }), { target: { value: customer.id } });
  expect(screen.getByRole('textbox', { name: 'Find by email' })).toBeTruthy();
  for (const name of ['Find', 'Confirm customer', 'Mark as teammate', 'Use for this approval']) {
    expect(screen.getByRole('button', { name })).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Confirm customer' }));
  await waitFor(() => expect(mock.setSpeakerMapping).toHaveBeenCalledWith('org-a', 'draft', 'customer', customer.id));
  expect(await screen.findByText('Same name · Verified by saved mapping')).toBeTruthy();
});

it.each([
  ['approved', false], ['approved', true], ['rejected', false], ['rejected', true],
] as const)('shows only applicable speaker actions for a %s draft (saved mapping: %s)', async (status, saved) => {
  mock.getSpeakerMapping.mockResolvedValue({
    mapping: saved ? { kind: 'customer', tracked_user_id: customer.id } : null,
    classification: saved ? 'customer' : null,
    tracked_user: saved ? customer : null,
  });
  await act(async () => {
    render(<GoogleMeetSpeakerReview {...props} status={status} approvalUser={customer.id} onApproveAs={vi.fn()} speaker={{
      google_user_id: 'users/200', display_name: 'Same name', verification: 'unverified_customer',
    }} />);
  });
  expect(mock.getSpeakerMapping).toHaveBeenCalledWith('org-a', 'draft');
  expect(screen.getByText(status === 'approved' ? 'Same name'
    : `Same name · ${saved ? 'Verified by saved mapping' : 'Unverified customer'}`)).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Tracked user' })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Find by email' })).toBeNull();
  const buttons = screen.queryAllByRole('button').map(button => button.textContent);
  expect(buttons).toEqual(saved ? ['Unlink'] : []);
});
