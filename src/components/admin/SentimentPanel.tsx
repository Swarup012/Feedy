'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageSquareHeart } from 'lucide-react';
import { useOrganization } from '@/context/OrganizationContext';
import { useFeatureAccess } from '@/components/ProFeatureGate';
import { Skeleton } from '@/components/ui/skeleton';
import { sentimentService, type Overview } from '@/services/sentimentService';
import { kinds, colors } from '@/app/admin/customer-sentiment/SentimentSummary';
import styles from './dashboard.module.css';

type State = 'loading' | 'ready' | 'disabled' | 'error' | 'locked' | 'forbidden';
const filters = { range: '8w', source: 'all' } as const;
const destination = '/admin/customer-sentiment?range=8w&source=all';
const date = (value: string) => new Date(value).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export function SentimentPanel() {
  const { organization, organizationRole } = useOrganization();
  const { loading: planLoading, hasAccess } = useFeatureAccess();
  const orgId = organization?.id;
  const allowedRole = ['owner', 'admin'].includes(organizationRole || '');
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ orgId?: string; state: State; overview?: Overview }>({ state: 'loading' });

  useEffect(() => {
    if (planLoading || !hasAccess || !allowedRole || !orgId) return;
    let active = true;
    setResult({ orgId, state: 'loading' });
    async function load() {
      try {
        const status = await sentimentService.status();
        if (!active) return;
        if (!status.enabled) { setResult({ orgId, state: 'disabled' }); return; }
        const overview = await sentimentService.overview(filters);
        if (!active) return;
        // Missing aggregates are unavailable, never a measured empty result.
        if (!Number.isFinite(overview?.totals?.reports_analyzed) || overview.totals.reports_analyzed < 0 ||
            !Number.isFinite(overview.range?.weeks) ||
            !Number.isFinite(Date.parse(overview.range?.from)) || !Number.isFinite(Date.parse(overview.range?.to)) ||
            kinds.some(kind => !Number.isFinite(overview.percentages?.[kind]) || overview.percentages[kind] < 0 || overview.percentages[kind] > 100)) {
          throw new Error('Sentiment aggregates unavailable');
        }
        setResult({ orgId, state: 'ready', overview });
      } catch (error: unknown) {
        if (!active) return;
        const response = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
        const state = response?.status === 403
          ? (['PLAN_UPGRADE_REQUIRED', 'SUBSCRIPTION_INACTIVE'].includes(response.data?.code || '') ? 'locked' : 'forbidden')
          : 'error';
        setResult({ orgId, state });
      }
    }
    load();
    return () => { active = false; };
  }, [orgId, allowedRole, planLoading, hasAccess, retry]);

  const state = planLoading ? 'loading' : !allowedRole ? 'forbidden' : !hasAccess ? 'locked'
    : !orgId || result.orgId !== orgId ? 'loading' : result.state;
  const overview = state === 'ready' ? result.overview : undefined;

  return (
    <section className={styles.sentiment} aria-labelledby="dashboard-sentiment-title">
      <h2 className="section-title" id="dashboard-sentiment-title">
        <MessageSquareHeart size={18} aria-hidden="true" />Customer sentiment
      </h2>
      {state === 'loading' ? (
        <div role="status" aria-label="Loading customer sentiment" className={styles.sentimentLoading}>
          <Skeleton className="h-4 w-32" /><Skeleton className="h-2 w-full" /><Skeleton className="h-4 w-40" />
        </div>
      ) : state === 'forbidden' ? (
        <p className="section-sub">You don’t have access to Customer Sentiment.</p>
      ) : state === 'locked' ? (
        <p className="section-sub">Customer sentiment is a Pro feature.</p>
      ) : state === 'disabled' ? (
        <p className="section-sub">Customer Sentiment isn’t active for this workspace yet.</p>
      ) : state === 'error' ? (
        <div role="alert">
          <p className="section-sub">Couldn’t load customer sentiment.</p>
          <button type="button" className="text-link" onClick={() => setRetry(value => value + 1)}>Retry</button>
        </div>
      ) : overview && (
        <>
          <p className="section-sub">Last {overview.range.weeks} weeks · All sources</p>
          <p className={styles.sentimentPeriod}>{date(overview.range.from)} – {date(overview.range.to)} · UTC</p>
          {overview.totals.reports_analyzed === 0 ? (
            <p className="section-sub">No feedback reports analyzed in this period. Reports appear as customers share feedback through Faddy and Slack.</p>
          ) : (
            <>
              <p className={styles.sentimentCount}>{overview.totals.reports_analyzed.toLocaleString()} feedback reports analyzed</p>
              <div className={styles.sentimentBar} role="img" aria-label={kinds.map(kind => `${kind} ${overview.percentages[kind]}%`).join(', ')}>
                {kinds.map(kind => <span key={kind} style={{ width: `${overview.percentages[kind]}%`, backgroundColor: colors[kind] }} />)}
              </div>
              <ul className={styles.sentimentLegend} aria-label="Sentiment breakdown">
                {kinds.map(kind => <li key={kind}>
                  <span aria-hidden="true" style={{ backgroundColor: colors[kind] }} />
                  <span className="capitalize">{kind}</span><strong>{overview.percentages[kind]}%</strong>
                </li>)}
              </ul>
            </>
          )}
        </>
      )}
      {state !== 'forbidden' && state !== 'loading' && (
        <Link href={destination} className="text-link">View customer sentiment →</Link>
      )}
    </section>
  );
}
