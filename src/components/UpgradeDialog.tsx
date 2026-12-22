'use client';

import { Button } from '@/components/ui/button';
import { Check, Sparkles, Crown, Zap } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import paddleService, { type SubscriptionInfo } from '@/services/paddleService';
import { PLANS, type PlanTier } from '@/config/plans';
import { useOrganization } from '@/context/OrganizationContext';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';

export interface UpgradeDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  featureName?: string;
  feature?: 'boards' | 'posts' | 'team_members' | 'roadmap_items';
  subscription?: SubscriptionInfo | null;
  onSuccess?: () => void;
}

const PADDLE_CLIENT_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || 'test_67753ae11c6f27e94e5909861a5';
const IS_SANDBOX = !PADDLE_CLIENT_TOKEN.startsWith('live_');

type UpgradePlan = Exclude<PlanTier, 'free'>;

const STARTER_HIGHLIGHTS = [
  '3 integrations',
  '100 AI chat credits/month',
  'Smartflow',
  'AI insight dashboard',
  'Slack & Discord severity alerts (keyword-based)',
];

const PRO_HIGHLIGHTS = [
  'Everything in Starter, plus:',
  'All integrations',
  'AI severity scoring',
  '300 AI chat credits/month',
  'Custom domain',
  'API access & webhooks',
];

export function UpgradeDialog({
  open,
  onOpenChange,
  subscription,
  onSuccess,
}: UpgradeDialogProps) {
  const { toast } = useToast();
  // Backend gates create-checkout / update-plan to the org owner (authorize(['owner'])).
  const { organizationRole } = useOrganization();
  const canManageBilling = organizationRole === 'owner';
  const [internalOpen, setInternalOpen] = useState(false);
  const dialogOpen = open ?? internalOpen;
  const isStandalone = open === undefined && onOpenChange === undefined;
  const [loading, setLoading] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [confirmPlan, setConfirmPlan] = useState<UpgradePlan | null>(null);
  const [fetchedSubscription, setFetchedSubscription] = useState<SubscriptionInfo>();

  const handleOpenChange = (nextOpen: boolean) => {
    if (open === undefined) setInternalOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  // Lock page scroll while the modal is open (the admin shell scrolls on .admin-main, not body)
  useEffect(() => {
    if (!dialogOpen) return;
    const main = document.querySelector<HTMLElement>('.admin-main');
    const previous = main?.style.overflow ?? '';
    if (main) main.style.overflow = 'hidden';
    return () => {
      if (main) main.style.overflow = previous;
    };
  }, [dialogOpen]);

  // Fetch subscription internally when not provided as prop
  useEffect(() => {
    if (subscription !== undefined) return; // prop explicitly provided (including null)
    if (!dialogOpen) {
      setFetchedSubscription(undefined);
      return;
    }
    let cancelled = false;
    paddleService.getSubscription().then((res) => {
      if (!cancelled && res.success) {
        setFetchedSubscription(res.data);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [subscription, dialogOpen]);

  // Use prop if provided, otherwise use internally fetched value
  const resolvedSubscription = subscription !== undefined ? subscription : fetchedSubscription;
  const hasActiveSub = resolvedSubscription?.hasActiveSubscription &&
    ['active', 'trialing'].includes(resolvedSubscription.status);
  const canSkipTrial = resolvedSubscription !== undefined && !hasActiveSub;

  // Sync billing cycle toggle with subscriber's actual cycle
  useEffect(() => {
    const cycle = resolvedSubscription?.billingCycle;
    if (cycle === 'monthly' || cycle === 'yearly') {
      setBillingCycle(cycle);
    }
    // If cycle is undefined/null/missing, keep the default ('monthly')
  }, [resolvedSubscription?.billingCycle]);

  const starterPrice = billingCycle === 'monthly' ? PLANS.starter.monthlyPrice : PLANS.starter.yearlyPrice;
  const proPrice = billingCycle === 'monthly' ? PLANS.pro.monthlyPrice : PLANS.pro.yearlyPrice;
  const starterSavings = Math.round((1 - PLANS.starter.yearlyPrice / PLANS.starter.monthlyPrice) * 100);
  const proSavings = Math.round((1 - PLANS.pro.yearlyPrice / PLANS.pro.monthlyPrice) * 100);
  const maxSavings = Math.max(starterSavings, proSavings);

  const handleUpgrade = async (plan: UpgradePlan) => {
    // Existing subscriber with active/trialing subscription → show confirmation first
    if (hasActiveSub) {
      setConfirmPlan(plan);
      return;
    }

    // New/free subscriber → create checkout session directly
    await executeCheckout(plan);
  };

  const executeCheckout = async (plan: UpgradePlan, skipTrial = false) => {
    try {
      setLoading(true);
      const response = await paddleService.createCheckoutSession({
        plan,
        billingCycle,
        skipTrial,
      });

      if (response.success && response.data.url) {
        if (response.data.transactionId) {
          try {
            if (!(window as any).Paddle) {
              const script = document.createElement('script');
              script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
              script.async = true;
              document.body.appendChild(script);
              await new Promise((resolve, reject) => {
                script.onload = () => resolve(true);
                script.onerror = () => reject(new Error('Failed to load Paddle'));
                setTimeout(() => reject(new Error('Timeout')), 10000);
              });
            }
            const Paddle = (window as any).Paddle;
            if (IS_SANDBOX) Paddle.Environment.set('sandbox');
            Paddle.Setup({ token: PADDLE_CLIENT_TOKEN });
            Paddle.Checkout.open({
              transactionId: response.data.transactionId,
              settings: {
                displayMode: 'overlay',
                theme: 'light',
                successUrl: window.location.origin + '/admin?checkout=success',
              },
            });
            handleOpenChange(false);
            setLoading(false);
            onSuccess?.();
            return;
          } catch {
            // fall through to redirect
          }
        }
        window.location.href = response.data.url;
      } else {
        throw new Error('Failed to create checkout session');
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to start checkout', variant: 'destructive' });
      setLoading(false);
    }
  };

  const confirmUpdate = async () => {
    if (!confirmPlan) return;
    try {
      setLoading(true);
      const response = await paddleService.updateSubscriptionPlan(confirmPlan, billingCycle);
      if (response.success) {
        toast({
          title: 'Plan updated',
          description: response.data.message || `Successfully switched to ${confirmPlan} plan.`,
        });
        handleOpenChange(false);
        onSuccess?.();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update plan';
      toast({ title: 'Error', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
      setConfirmPlan(null);
    }
  };

  const confirmPrice = confirmPlan === 'starter' ? starterPrice : proPrice;
  const isTrialing = resolvedSubscription?.status === 'trialing';

  const ownerOnlyNote = (
    <p className="w-full text-center text-xs text-muted-foreground" data-testid="owner-only-note">
      Ask your organization owner to upgrade
    </p>
  );

  const renderPlanButtons = (plan: UpgradePlan) => {
    if (!canManageBilling) return ownerOnlyNote;
    const isPro = plan === 'pro';

    return (
      <div className="mt-5 flex flex-col gap-1.5">
        <Button
          type="button"
          onClick={() => handleUpgrade(plan)}
          disabled={loading}
          variant={isPro ? 'default' : 'outline'}
          className="w-full px-3 py-[9px] text-sm font-medium"
        >
          Start free trial
        </Button>
        {canSkipTrial && (
          <Button
            type="button"
            onClick={() => executeCheckout(plan, true)}
            disabled={loading}
            variant="ghost"
            className="w-full border border-transparent px-3 py-[9px] text-sm font-medium text-foreground/80 hover:bg-muted"
          >
            Skip trial &amp; pay
          </Button>
        )}
      </div>
    );
  };

  const renderPlanCard = (plan: UpgradePlan) => {
    const isPro = plan === 'pro';
    const price = isPro ? proPrice : starterPrice;
    const yearlyTotal = isPro ? PLANS.pro.yearlyTotal : PLANS.starter.yearlyTotal;
    const highlights = isPro ? PRO_HIGHLIGHTS : STARTER_HIGHLIGHTS;

    return (
      <div
        className={cn(
          'flex flex-col rounded-[10px] border bg-background p-5',
          isPro ? 'border-primary' : 'border-border',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {isPro ? (
              <Crown className="h-4 w-4 text-warning" />
            ) : (
              <Zap className="h-4 w-4 text-primary" />
            )}
            <span className="text-[15px] font-semibold text-foreground">
              {isPro ? 'Pro' : 'Starter'}
            </span>
          </div>
          {isPro && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
              Recommended
            </span>
          )}
        </div>

        <div className="mt-3 flex items-baseline gap-1">
          <span className="text-[30px] font-semibold tracking-[-0.02em] text-foreground">
            ${price}
          </span>
          <span className="text-sm text-muted-foreground">/mo</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {billingCycle === 'yearly'
            ? `Billed yearly ($${yearlyTotal}/yr)`
            : 'Billed monthly'}
        </p>

        <ul className="mt-4 flex-1 space-y-2">
          {highlights.map((feat) => (
            <li key={feat} className="flex items-start gap-2 text-[13px] text-foreground">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.5} />
              <span className="leading-snug">{feat}</span>
            </li>
          ))}
        </ul>

        {renderPlanButtons(plan)}
      </div>
    );
  };

  const dialogContent = (
    <DialogContent
      overlayClassName="z-[400] bg-[rgba(24,24,27,0.45)]"
      className="z-[400] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[760px] gap-0 overflow-y-auto rounded-xl border-border bg-background p-6 sm:max-w-[760px] sm:rounded-xl"
    >
      <DialogHeader className="gap-1 pr-8 text-left">
        <DialogTitle className="flex items-center gap-2 text-base font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />
          Upgrade to unlock this feature
        </DialogTitle>
        <DialogDescription className="text-xs">
          7-day free trial on both plans. No credit card required.
        </DialogDescription>
      </DialogHeader>

      {/* Billing toggle */}
      <div className="mt-4">
        <div className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label="Billing cycle">
          {(['monthly', 'yearly'] as const).map((cycle) => {
            const active = billingCycle === cycle;
            return (
              <button
                key={cycle}
                type="button"
                aria-pressed={active}
                onClick={() => setBillingCycle(cycle)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border border-border bg-background text-foreground'
                    : 'border border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {cycle === 'monthly' ? 'Monthly' : 'Yearly'}
                {cycle === 'yearly' && (
                  <span className="text-[11px] font-semibold text-success">
                    Save up to {maxSavings}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Plan cards */}
      <div
        className="mt-4 grid gap-4"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}
      >
        {renderPlanCard('starter')}
        {renderPlanCard('pro')}
      </div>
    </DialogContent>
  );

  const confirmDialog = (
    <ConfirmDialog
      open={!!confirmPlan}
      onOpenChange={(v) => { if (!v) setConfirmPlan(null); }}
      title={`Switch to ${confirmPlan ? PLANS[confirmPlan].name : ''}?`}
      description={
        isTrialing
          ? `Since you're still in your trial, you won't be charged today. Your plan will change to ${confirmPlan ? PLANS[confirmPlan].name : ''} at $${confirmPrice}/mo.`
          : `You'll be charged a prorated amount today based on your billing cycle. Your new plan will be ${confirmPlan ? PLANS[confirmPlan].name : ''} at $${confirmPrice}/mo.`
      }
      confirmLabel={isTrialing ? 'Switch Plan' : `Pay $${confirmPrice}/mo`}
      onConfirm={confirmUpdate}
    />
  );

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
        {isStandalone && (
          canManageBilling ? (
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Upgrade
              </Button>
            </DialogTrigger>
          ) : ownerOnlyNote
        )}
        {dialogContent}
      </Dialog>
      {confirmDialog}
    </>
  );
}
