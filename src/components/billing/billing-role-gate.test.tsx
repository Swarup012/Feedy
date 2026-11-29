import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { SubscriptionInfo } from '@/services/paddleService';

const org = vi.hoisted(() => ({ role: 'owner' as string | null }));
const paddle = vi.hoisted(() => ({
  getSubscription: vi.fn<() => Promise<{ success: boolean; data?: SubscriptionInfo }>>(),
  createCheckoutSession: vi.fn(async () => ({ success: false })),
}));

vi.mock('@/context/OrganizationContext', () => ({
  useOrganization: () => ({ organizationRole: org.role }),
}));

// paddleService pulls in the Supabase client, which needs env vars this suite doesn't have.
vi.mock('@/services/paddleService', () => ({
  __esModule: true,
  default: paddle,
}));

import { PlanCard } from '@/components/billing/PlanCard';
import { UpgradeDialog } from '@/components/UpgradeDialog';

const noop = () => {};

const starterSubscription: SubscriptionInfo = {
  status: 'active',
  plan: 'starter',
  trialEndsAt: null,
  currentPeriodStart: '2026-01-01',
  currentPeriodEnd: '2026-11-01',
  cancelAtPeriodEnd: false,
  hasActiveSubscription: true,
  billingProvider: 'paddle',
};

const freeSubscription: SubscriptionInfo = {
  ...starterSubscription,
  status: 'free',
  plan: 'free',
  hasActiveSubscription: false,
  currentPeriodEnd: null,
};

function renderPlanCard(subscription: SubscriptionInfo, role: string | null) {
  org.role = role;
  return render(
    <PlanCard
      subscription={subscription}
      onUpgrade={noop}
      onDowngrade={noop}
      onCancel={noop}
      actionLoading={false}
    />,
  );
}

const NOTE = 'Only the organization owner can change billing.';

describe('PlanCard billing role gate (used by /admin/billing and Organization > Billing tab)', () => {
  beforeEach(() => {
    org.role = 'owner';
  });

  it('owner sees Upgrade and Cancel buttons', () => {
    renderPlanCard(starterSubscription, 'owner');
    expect(screen.getByRole('button', { name: /Upgrade to Pro/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Cancel Subscription/ })).toBeTruthy();
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('admin sees no billing buttons, sees owner-only note', () => {
    renderPlanCard(starterSubscription, 'admin');
    expect(screen.queryByRole('button', { name: /Upgrade to Pro/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cancel Subscription/ })).toBeNull();
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it('member sees no billing buttons, sees owner-only note', () => {
    renderPlanCard(starterSubscription, 'member');
    expect(screen.queryByRole('button', { name: /Upgrade to Pro/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cancel Subscription/ })).toBeNull();
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it('owner on the free plan sees Choose a Plan', () => {
    renderPlanCard(freeSubscription, 'owner');
    expect(screen.getByRole('button', { name: /Choose a Plan/ })).toBeTruthy();
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('member on the free plan sees no Choose a Plan', () => {
    renderPlanCard(freeSubscription, 'member');
    expect(screen.queryByRole('button', { name: /Choose a Plan/ })).toBeNull();
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it('read-only info stays visible for non-owners', () => {
    renderPlanCard(starterSubscription, 'member');
    expect(screen.getByText('Starter')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('$25')).toBeTruthy();
  });

  it('unknown role (null, still loading) fails closed', () => {
    renderPlanCard(starterSubscription, null);
    expect(screen.queryByRole('button', { name: /Upgrade to Pro/ })).toBeNull();
    expect(screen.getByText(NOTE)).toBeTruthy();
  });
});

const UPGRADE_NOTE = 'Ask your organization owner to upgrade';
const payNowLabel = /Skip trial, pay now/;

describe('UpgradeDialog (feature-gate upsell) billing role gate', () => {
  beforeEach(() => {
    org.role = 'owner';
    paddle.getSubscription.mockReset().mockResolvedValue({ success: false });
    paddle.createCheckoutSession.mockClear();
  });

  it('owner sees trial and immediate checkout buttons for both plans', () => {
    org.role = 'owner';
    render(<UpgradeDialog open={true} onOpenChange={noop} subscription={null} />);
    expect(screen.getAllByRole('button', { name: /Start Free Trial/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: payNowLabel })).toHaveLength(2);
    expect(screen.queryByTestId('owner-only-note')).toBeNull();
  });

  it('admin sees no trial buttons, sees owner-only note', () => {
    org.role = 'admin';
    render(<UpgradeDialog open={true} onOpenChange={noop} subscription={null} />);
    expect(screen.queryAllByRole('button', { name: /Start Free Trial/ })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: payNowLabel })).toBeNull();
    expect(screen.getAllByTestId('owner-only-note').length).toBeGreaterThan(0);
  });

  it('member sees no trial buttons, sees owner-only note', () => {
    org.role = 'member';
    render(<UpgradeDialog open={true} onOpenChange={noop} subscription={null} />);
    expect(screen.queryAllByRole('button', { name: /Start Free Trial/ })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: payNowLabel })).toBeNull();
    expect(screen.getAllByTestId('owner-only-note').length).toBeGreaterThan(0);
  });

  it.each([
    { plan: 'starter', buttonIndex: 0, billingCycle: 'monthly' },
    { plan: 'pro', buttonIndex: 1, billingCycle: 'yearly' },
  ])('requests immediate checkout for $plan with $billingCycle billing', async ({ plan, buttonIndex, billingCycle }) => {
    paddle.getSubscription.mockResolvedValue({ success: true, data: freeSubscription });
    render(<UpgradeDialog open={true} onOpenChange={noop} featureName="Webhooks" />);

    const buttons = await screen.findAllByRole('button', { name: payNowLabel });
    if (billingCycle === 'yearly') fireEvent.click(screen.getByRole('button', { name: /Yearly/ }));
    fireEvent.click(buttons[buttonIndex]);

    expect(paddle.createCheckoutSession).toHaveBeenCalledExactlyOnceWith({ plan, billingCycle, skipTrial: true });
    await waitFor(() => expect((buttons[buttonIndex] as HTMLButtonElement).disabled).toBe(false));
  });

  it.each(['active', 'trialing'])('hides immediate checkout for a %s subscription', (status) => {
    render(<UpgradeDialog open={true} onOpenChange={noop} subscription={{ ...starterSubscription, status }} />);

    expect(screen.queryByRole('button', { name: payNowLabel })).toBeNull();
  });

  it('standalone trigger: owner can open the upgrade dialog, member gets the note instead', async () => {
    org.role = 'owner';
    paddle.getSubscription.mockResolvedValue({ success: true, data: freeSubscription });
    const ownerView = render(<UpgradeDialog />);
    fireEvent.click(screen.getByRole('button', { name: /^Upgrade$/ }));
    expect(await screen.findAllByRole('button', { name: payNowLabel })).toHaveLength(2);
    ownerView.unmount();

    org.role = 'member';
    render(<UpgradeDialog subscription={null} />);
    expect(screen.queryByRole('button', { name: /^Upgrade$/ })).toBeNull();
    expect(screen.getByTestId('owner-only-note').textContent).toContain(UPGRADE_NOTE);
  });
});
