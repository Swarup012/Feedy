'use client';

import { FeatureGate, useFeatureAccess } from '@/components/ProFeatureGate';
import type { PlanFeatures } from '@/config/plans';

interface PaidFeatureGateProps {
  children: React.ReactNode;
  featureName?: string;
  /** Plan feature key that unlocks this content. Defaults to "any paid plan". */
  feature?: keyof PlanFeatures;
  description?: string;
}

export function PaidFeatureGate({
  children,
  featureName = 'this feature',
  feature,
  description,
}: PaidFeatureGateProps) {
  const { loading, hasAccess, requiredPlan } = useFeatureAccess(feature, !feature);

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
