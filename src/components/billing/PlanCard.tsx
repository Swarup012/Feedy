'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Zap, ArrowDown, XCircle, Loader2 } from 'lucide-react';
import { SubscriptionInfo } from '@/services/paddleService';
import { PLANS } from '@/config/plans';
import { useOrganization } from '@/context/OrganizationContext';

interface PlanCardProps {
  subscription: SubscriptionInfo;
  onUpgrade: () => void;
  onDowngrade: () => void;
  onCancel: () => void;
  actionLoading: boolean;
}

export function PlanCard({
  subscription,
  onUpgrade,
  onDowngrade,
  onCancel,
  actionLoading,
}: PlanCardProps) {
  // Backend gates create-checkout / cancel / update-plan to the org owner (authorize(['owner'])).
  const { organizationRole } = useOrganization();
  const canManageBilling = organizationRole === 'owner';

  const planName = subscription.plan
    ? subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)
    : 'Free';

  const isActive = subscription.status === 'active';
  const isTrialing = subscription.status === 'trialing';
  const isCancelled = subscription.cancelAtPeriodEnd;
  const isFree = subscription.plan === 'free' && !subscription.hasActiveSubscription;

  const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
    active: { label: 'Active', variant: 'default' },
    trialing: { label: 'Trial', variant: 'secondary' },
    past_due: { label: 'Past Due', variant: 'destructive' },
    canceled: { label: 'Canceled', variant: 'outline' },
    incomplete: { label: 'Incomplete', variant: 'destructive' },
    free: { label: 'Free Plan', variant: 'outline' },
  };

  const status = statusConfig[subscription.status] || statusConfig.free;

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  const getPrice = () => {
    if (isFree) return null;
    const plan = PLANS[subscription.plan as keyof typeof PLANS];
    if (!plan) return null;
    const isYearly = subscription.billingCycle === 'yearly';
    return {
      amount: isYearly ? plan.yearlyPrice : plan.monthlyPrice,
      period: 'month',
      total: isYearly ? plan.yearlyTotal : null,
    };
  };

  const price = getPrice();

  const subtitle = isFree
    ? 'Upgrade to unlock integrations, AI features and more.'
    : isTrialing && subscription.currentPeriodEnd
      ? `Trial ends ${formatDate(subscription.currentPeriodEnd)}. You'll be charged unless you cancel before then.`
      : isActive && subscription.currentPeriodEnd
        ? `Renews ${formatDate(subscription.currentPeriodEnd)}`
        : isCancelled && subscription.currentPeriodEnd
          ? `Ends ${formatDate(subscription.currentPeriodEnd)}. No further charges.`
          : 'Manage your subscription';

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-foreground">
            {planName}
          </h3>
          {!isFree && <Badge variant={status.variant}>{status.label}</Badge>}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{subtitle}</p>
        {isCancelled && subscription.currentPeriodEnd && !isFree && (
          <p className="mt-1 text-[13px] text-muted-foreground">
            Access continues until {formatDate(subscription.currentPeriodEnd)}. No further charges.
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
        {price && (
          <div className="sm:text-right">
            <p className="text-[22px] font-semibold text-foreground">${price.amount}</p>
            <p className="text-xs text-muted-foreground">
              per {price.period}
              {price.total ? ` · Billed $${price.total}/year` : ''}
            </p>
          </div>
        )}

        {/* Action Buttons — owner only (billing mutations are 403 for everyone else) */}
        {!canManageBilling ? (
          <p className="text-sm text-muted-foreground" data-testid="owner-only-note">
            Only the organization owner can change billing.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {isFree ? (
              <Button onClick={onUpgrade}>
                <Zap className="h-4 w-4" />
                Choose a plan
              </Button>
            ) : (
              <>
                {subscription.plan === 'starter' && !isCancelled && (
                  <Button onClick={onUpgrade} disabled={actionLoading}>
                    {actionLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                    Upgrade to Pro
                  </Button>
                )}

                {subscription.plan === 'pro' && !isCancelled && (
                  <Button variant="outline" onClick={onDowngrade} disabled={actionLoading}>
                    {actionLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                    Downgrade to Starter
                  </Button>
                )}

                {!isCancelled && (
                  <Button
                    variant="ghost"
                    className="text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={onCancel}
                    disabled={actionLoading}
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Subscription
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
