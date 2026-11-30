'use client';

import { useOrganization } from '@/context/OrganizationContext';
import { Lock, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import { Button } from '@/components/ui/button';
import {
  isFree,
  planAllowsFeature,
  resolvePlan,
  type PlanFeatures,
  type PlanTier,
} from '@/config/plans';

const PLAN_ORDER: PlanTier[] = ['free', 'starter', 'pro'];

function cheapestPlanFor(feature: keyof PlanFeatures): PlanTier {
  return PLAN_ORDER.find((tier) => planAllowsFeature(tier, feature)) ?? 'pro';
}

function planLabel(plan: PlanTier): string {
  if (plan === 'starter') return 'Starter';
  if (plan === 'pro') return 'Pro';
  return 'Free';
}

export function useFeatureAccess(
  feature?: keyof PlanFeatures,
  paidOnly = false,
): {
  loading: boolean;
  hasAccess: boolean;
  requiredPlan: PlanTier;
} {
  const { organization, loading } = useOrganization();
  const plan = resolvePlan(organization);

  const hasAccess = feature
    ? planAllowsFeature(plan, feature)
    : paidOnly
      ? !isFree(organization)
      : plan === 'pro';

  const requiredPlan = feature
    ? cheapestPlanFor(feature)
    : paidOnly
      ? 'starter'
      : 'pro';

  return { loading, hasAccess, requiredPlan };
}

export interface LockedFeatureBlockProps {
  featureName: string;
  requiredPlan: PlanTier;
  description?: string;
  onUpgrade: () => void;
}

/**
 * Flat, reusable plan-gate block. Renders under the page's own header so the
 * header and its actions stay visible when a feature is locked.
 */
export function LockedFeatureBlock({
  featureName,
  requiredPlan,
  description,
  onUpgrade,
}: LockedFeatureBlockProps) {
  const label = planLabel(requiredPlan);

  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-border px-6 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
        <Lock className="h-5 w-5 text-muted-foreground" />
      </span>
      <p className="text-[15px] font-semibold text-foreground">
        {featureName} is a {label} feature
      </p>
      <p className="max-w-[320px] text-[13px] leading-relaxed text-muted-foreground">
        {description ? `${description} ` : ''}
        Upgrade to {label} to use this feature.
      </p>
      <Button size="sm" className="mt-3.5 gap-1.5" onClick={onUpgrade}>
        <Sparkles className="h-3.5 w-3.5" />
        Upgrade
      </Button>
    </div>
  );
}

interface FeatureGateProps {
  children: React.ReactNode;
  featureName: string;
  description?: string;
  loading: boolean;
  hasAccess: boolean;
  requiredPlan: PlanTier;
}

export function FeatureGate({
  children,
  featureName,
  description,
  loading,
  hasAccess,
  requiredPlan,
}: FeatureGateProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  if (loading) return <>{children}</>;
  if (hasAccess) return <>{children}</>;

  return (
    <>
      <UpgradeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        featureName={featureName}
      />
      <LockedFeatureBlock
        featureName={featureName}
        requiredPlan={requiredPlan}
        description={description}
        onUpgrade={() => setDialogOpen(true)}
      />
    </>
  );
}

interface ProFeatureGateProps {
  children: React.ReactNode;
  featureName?: string;
  /**
   * Plan feature key from PLANS config. When set, access is derived from the
   * config instead of a hardcoded plan name, so the gate follows pricing.
   * When omitted, the gate stays Pro-only.
   */
  feature?: keyof PlanFeatures;
  description?: string;
}

export function ProFeatureGate({
  children,
  featureName = 'this feature',
  feature,
  description,
}: ProFeatureGateProps) {
  const { loading, hasAccess, requiredPlan } = useFeatureAccess(feature);

  return (
    <FeatureGate
      featureName={featureName}
      description={description}
      loading={loading}
      hasAccess={hasAccess}
      requiredPlan={requiredPlan}
    >
      {children}
    </FeatureGate>
  );
}
