import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  render(<GoogleMeetSpeakerReview {...props} speaker={{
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
  render(<GoogleMeetSpeakerReview {...props} speaker={{
    google_user_id: 'users/200', display_name: 'Same name', verification: 'unverified_customer',
  }} />);
  expect(screen.getByText('Same name · Unverified customer')).toBeTruthy();
  fireEvent.change(await screen.findByRole('combobox', { name: 'Tracked user' }), { target: { value: customer.id } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm customer' }));
  await waitFor(() => expect(mock.setSpeakerMapping).toHaveBeenCalledWith('org-a', 'draft', 'customer', customer.id));
  expect(await screen.findByText('Same name · Verified by saved mapping')).toBeTruthy();
});
