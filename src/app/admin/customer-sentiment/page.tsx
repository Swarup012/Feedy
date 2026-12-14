'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProFeatureGate, LockedFeatureBlock, useFeatureAccess } from '@/components/ProFeatureGate';
import { useOrganization } from '@/context/OrganizationContext';
import { sentimentService, type Filters, type Overview, type Status, type Topic } from '@/services/sentimentService';
import { RefreshSentiment } from './RefreshSentiment';
import { WIDE_CONTAINER } from '@/lib/layout-constants';
import { SentimentOverview, SentimentTopics } from './SentimentSummary';
import { SentimentTrend } from './SentimentTrend';
import { FixNext } from './FixNext';

function Dashboard() {
  const { organization, organizationRole } = useOrganization();
  const { loading: planLoading, hasAccess } = useFeatureAccess();
  const params = useSearchParams(); const router = useRouter();
  const range: Filters['range'] = params.get('range') === '4w' ? '4w' : '8w';
  const source: Filters['source'] = params.get('source') === 'direct' ? 'direct' : params.get('source') === 'slack' ? 'slack' : 'all';
  const fixture = process.env.NODE_ENV !== 'production' && params.get('fixture') === '1';
  const fixtureTopicCount = fixture ? params.get('fixtureTopics') : null;
  const [statusOrg, setStatusOrg] = useState<string>();
  const orgId = organization?.id;
  const [status, setStatus] = useState<Status | null>(null); const [overview, setOverview] = useState<Overview | null>(null); const [topics, setTopics] = useState<Topic[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'locked' | 'forbidden'>('loading'); const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (planLoading || !hasAccess || !['owner', 'admin'].includes(organizationRole || '')) return;
    let active = true; setState('loading');
    async function load() {
      try {
        if (fixture && process.env.NODE_ENV !== 'production') { const sample = await import('./fixture'); if (active) { setStatus(sample.status); setOverview(sample.overview); setTopics(sample.sampleTopics(fixtureTopicCount)); setState('ready'); } return; }
        const s = await sentimentService.status();
        if (!active) return;
        setStatus(s);
        setStatusOrg(orgId);
        if (!s.enabled) { setOverview(null); setTopics([]); setState('ready'); return; }
        const [o, t] = await Promise.all([sentimentService.overview({ range, source }), sentimentService.topics({ range, source })]);
        if (active) { setOverview(o); setTopics(t.topics); setState('ready'); }
      } catch (error: unknown) { if (active) { const e = error as { response?: { status?: number; data?: { code?: string } } }; setState(e.response?.status === 403 ? (e.response.data?.code === 'PLAN_UPGRADE_REQUIRED' || e.response.data?.code === 'SUBSCRIPTION_INACTIVE' ? 'locked' : 'forbidden') : 'error'); } }
    }
    load(); return () => { active = false; };
  }, [range, source, retry, fixture, fixtureTopicCount, planLoading, hasAccess, organizationRole, orgId]);
  const reload = useCallback(() => setRetry(value => value + 1), []);
  const showRefresh = !fixture && !planLoading && hasAccess && ['owner', 'admin'].includes(organizationRole || '') &&
    state !== 'locked' && state !== 'forbidden' && status?.enabled && orgId === statusOrg && orgId;
  const fixNext = (fixture || (orgId && orgId === statusOrg))
    ? <FixNext key={fixture ? 'fixture' : orgId} fixture={fixture} />
    : null;
  function filter(key: string, value: string) { const next = new URLSearchParams(params.toString()); next.set(key, value); router.replace(`?${next.toString()}`); }
  return <div className={`${WIDE_CONTAINER} flex flex-col gap-[var(--space-md)] pt-[var(--space-lg)] pb-[var(--space-xl)] text-[#1f1f1e] dark:text-foreground`}>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="type-page-title text-[22px] font-semibold tracking-[-0.01em]">Customer sentiment</h1>
        <p className="mt-1 text-xs text-[#6b6b66] dark:text-muted-foreground">
          How customers feel, based on feedback reports Faddy received.{fixture && ' Sample data.'}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <label className="sr-only" htmlFor="sentiment-range">Date range</label>
        <select id="sentiment-range" disabled={fixture} className="min-w-[140px] rounded-md border border-[#e1e1de] bg-background px-2.5 py-2 text-sm dark:border-border" value={fixture ? '8w' : range} onChange={e => filter('range', e.target.value)}>
          <option value="8w">Last 8 weeks</option><option value="4w">Last 4 weeks</option>
        </select>
        <label className="sr-only" htmlFor="sentiment-source">Source</label>
        <select id="sentiment-source" disabled={fixture} className="min-w-[140px] rounded-md border border-[#e1e1de] bg-background px-2.5 py-2 text-sm dark:border-border" value={fixture ? 'all' : source} onChange={e => filter('source', e.target.value)}>
          <option value="all">All sources</option><option value="direct">Direct</option><option value="slack">Slack</option>
        </select>
        {showRefresh && <RefreshSentiment key={showRefresh} onComplete={reload} />}
      </div>
      {fixture && <p className="basis-full text-xs text-[#6b6b66] dark:text-muted-foreground">Filters are disabled for sample data.</p>}
    </header>
    {planLoading ? <div role="status" className="h-48 animate-pulse rounded-lg bg-muted"><span className="sr-only">Loading sentiment</span></div> : !['owner', 'admin'].includes(organizationRole || '') ? <p>You don’t have access to Customer Sentiment.</p> : <ProFeatureGate featureName="Customer Sentiment">{state === 'locked' ? <LockedFeatureBlock featureName="Customer Sentiment" requiredPlan="pro" onUpgrade={() => router.push('/admin/billing')} /> : state === 'forbidden' ? <p>You don’t have access to Customer Sentiment.</p> : state === 'loading' ? <div role="status" className="h-48 animate-pulse rounded-lg bg-muted"><span className="sr-only">Loading sentiment</span></div> : state === 'error' ? <div role="alert"><p>Couldn’t load customer sentiment.</p><button className="mt-3 rounded-md border px-4 py-2 text-sm" onClick={() => setRetry(v => v + 1)}>Retry</button></div> : !status?.enabled ? <p>Customer Sentiment isn’t active for this workspace yet</p> : !overview?.totals.reports_analyzed ? <><p>Reports appear as customers share feedback through Faddy and Slack</p>{fixNext}</> : <>
      <SentimentOverview overview={overview} topics={topics} />
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,1fr)] xl:gap-10">
        <SentimentTrend weeks={overview.weekly} />
        {fixNext}
      </div>
      <SentimentTopics topics={topics} weeks={overview.range.weeks} />
    </>}</ProFeatureGate>}
  </div>;
}
export default function CustomerSentimentPage() { return <Suspense fallback={<div role="status">Loading sentiment</div>}><Dashboard /></Suspense>; }
