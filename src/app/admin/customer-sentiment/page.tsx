'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProFeatureGate, LockedFeatureBlock, useFeatureAccess } from '@/components/ProFeatureGate';
import { useOrganization } from '@/context/OrganizationContext';
import { sentimentService, type Filters, type Overview, type Status, type Topic, type Sentiment } from '@/services/sentimentService';
import { RefreshSentiment } from './RefreshSentiment';
import { topicLabel, weekLabel } from './topics';

const kinds: Sentiment[] = ['positive', 'neutral', 'mixed', 'negative'];
const colors: Record<Sentiment, string> = { positive: '#12b76a', neutral: '#a3a3a0', mixed: '#f79009', negative: '#f04438' };
const change = (current: number, previous: number) => previous === 0 ? '—' : `${current >= previous ? '+' : ''}${Math.round((current - previous) / previous * 100)}%`;
function Bar({ counts, total }: { counts: Record<Sentiment, number>; total: number }) { return <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">{kinds.map(k => <span key={k} style={{ width: `${total ? counts[k] / total * 100 : 0}%`, backgroundColor: colors[k] }} />)}</div>; }
function Dashboard() {
  const { organization, organizationRole } = useOrganization();
  const { loading: planLoading, hasAccess } = useFeatureAccess();
  const params = useSearchParams(); const router = useRouter();
  const range: Filters['range'] = params.get('range') === '4w' ? '4w' : '8w';
  const source: Filters['source'] = params.get('source') === 'direct' ? 'direct' : params.get('source') === 'slack' ? 'slack' : 'all';
  const fixture = process.env.NODE_ENV !== 'production' && params.get('fixture') === '1';
  const [statusOrg, setStatusOrg] = useState<string>();
  const orgId = organization?.id;
  const [status, setStatus] = useState<Status | null>(null); const [overview, setOverview] = useState<Overview | null>(null); const [topics, setTopics] = useState<Topic[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'locked' | 'forbidden'>('loading'); const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (planLoading || !hasAccess || !['owner', 'admin'].includes(organizationRole || '')) return;
    let active = true; setState('loading');
    async function load() {
      try {
        if (fixture && process.env.NODE_ENV !== 'production') { const sample = await import('./fixture'); if (active) { setStatus(sample.status); setOverview(sample.overview); setTopics(sample.topics.topics); setState('ready'); } return; }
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
  }, [range, source, retry, fixture, planLoading, hasAccess, organizationRole, orgId]);
  const reload = useCallback(() => setRetry(value => value + 1), []);
  const showRefresh = !fixture && !planLoading && hasAccess && ['owner', 'admin'].includes(organizationRole || '') &&
    state !== 'locked' && state !== 'forbidden' && status?.enabled && orgId === statusOrg && orgId;
  function filter(key: string, value: string) { const next = new URLSearchParams(params.toString()); next.set(key, value); router.replace(`?${next.toString()}`); }
  return <div className="mx-auto w-full max-w-7xl space-y-8 p-4 text-foreground sm:p-8">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Customer sentiment</h1><p className="mt-1 text-sm text-muted-foreground">How customers feel, based on feedback reports Faddy received.</p></div><div className="flex flex-wrap items-start gap-2"><label className="sr-only" htmlFor="sentiment-range">Date range</label><select id="sentiment-range" className="rounded-md border bg-background px-3 py-2 text-sm" value={range} onChange={e => filter('range', e.target.value)}><option value="8w">Last 8 weeks</option><option value="4w">Last 4 weeks</option></select><label className="sr-only" htmlFor="sentiment-source">Source</label><select id="sentiment-source" className="rounded-md border bg-background px-3 py-2 text-sm" value={source} onChange={e => filter('source', e.target.value)}><option value="all">All sources</option><option value="direct">Direct</option><option value="slack">Slack</option></select>{showRefresh && <RefreshSentiment key={showRefresh} onComplete={reload} />}</div></header>
    {planLoading ? <div role="status" className="h-48 animate-pulse rounded-lg bg-muted"><span className="sr-only">Loading sentiment</span></div> : !['owner', 'admin'].includes(organizationRole || '') ? <p>You don’t have access to Customer Sentiment.</p> : <ProFeatureGate featureName="Customer Sentiment">{state === 'locked' ? <LockedFeatureBlock featureName="Customer Sentiment" requiredPlan="pro" onUpgrade={() => router.push('/admin/billing')} /> : state === 'forbidden' ? <p>You don’t have access to Customer Sentiment.</p> : state === 'loading' ? <div role="status" className="h-48 animate-pulse rounded-lg bg-muted"><span className="sr-only">Loading sentiment</span></div> : state === 'error' ? <div role="alert"><p>Couldn’t load customer sentiment.</p><button className="mt-3 rounded-md border px-4 py-2 text-sm" onClick={() => setRetry(v => v + 1)}>Retry</button></div> : !status?.enabled ? <p>Customer Sentiment isn’t active for this workspace yet</p> : !overview?.totals.reports_analyzed ? <p>Reports appear as customers share feedback through Faddy and Slack</p> : <>
      <section aria-label="Sentiment overview" className="space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><span className="text-4xl font-semibold">{overview.percentages.positive}%</span><span className="ml-3 text-sm">of feedback is positive</span></div><span className="text-sm text-muted-foreground" title="One report per customer, topic and week">{overview.totals.reports_analyzed} feedback reports analyzed ⓘ</span></div><Bar counts={overview.totals} total={overview.totals.reports_analyzed} /><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{kinds.map(k => <div key={k} className="rounded-lg border p-4"><div className="flex items-center gap-2 text-sm capitalize"><span className="h-2 w-2 rounded-full" style={{ background: colors[k] }} />{k}</div><div className="mt-2 text-xl font-semibold">{overview.totals[k]} <span className="text-sm font-normal text-muted-foreground">({overview.percentages[k]}%)</span></div><div className="mt-1 text-xs text-muted-foreground">{change(overview.totals[k], overview.previous[k])} vs previous period</div></div>)}</div></section>
      <section><h2 className="text-base font-semibold">Trend</h2><p className="mt-1 text-sm text-muted-foreground">Positive and negative share of reports per week. Week in progress is outlined.</p><div className="mt-5 overflow-x-auto"><div className="flex min-w-[500px] items-end gap-3 border-b pb-2" aria-hidden="true">{overview.weekly.map(w => <div key={w.week_start} className="flex flex-1 flex-col items-center gap-2"><div className={`flex h-32 w-full items-end gap-1 ${w.partial ? 'rounded border border-dashed p-1' : ''}`}><div className="w-1/2 rounded-t" style={{ height: `${w.volume ? w.positive / w.volume * 100 : 0}%`, background: colors.positive }} /><div className="w-1/2 rounded-t" style={{ height: `${w.volume ? w.negative / w.volume * 100 : 0}%`, background: colors.negative }} /></div><span className="text-xs text-muted-foreground">{weekLabel(w.week_start)}{w.partial ? ' *' : ''}</span></div>)}</div></div><p className="mt-2 text-xs text-muted-foreground">Green positive · Red negative · * Week in progress</p><table className="sr-only"><caption>Weekly sentiment reports</caption><thead><tr><th>Week</th><th>Positive</th><th>Neutral</th><th>Mixed</th><th>Negative</th><th>Volume</th></tr></thead><tbody>{overview.weekly.map(w => <tr key={w.week_start}><th>{weekLabel(w.week_start)} {w.partial && 'Week in progress'}</th>{kinds.map(k => <td key={k}>{w[k]}</td>)}<td>{w.volume}</td></tr>)}</tbody></table></section>
      <section><h2 className="text-base font-semibold">What’s driving sentiment</h2><p className="mt-1 text-sm text-muted-foreground">Topics by report volume. Change compares report counts with the previous period.</p><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-3 font-normal">Topic</th><th className="font-normal">Reports</th><th className="w-1/3 font-normal">Sentiment</th><th className="pl-4 font-normal">Change</th></tr></thead><tbody>{topics.map(t => <tr key={t.topic} className="border-b"><th className="py-4 font-medium">{topicLabel(t.topic)}</th><td>{t.reports}</td><td><Bar counts={t} total={t.reports} /><span className="mt-1 block text-xs text-muted-foreground">{kinds.map(k => `${k} ${t[k]}`).join(' · ')}</span></td><td className="pl-4">{change(t.reports, t.previous_reports)}</td></tr>)}</tbody></table></div></section>
    </>}</ProFeatureGate>}
  </div>;
}
export default function CustomerSentimentPage() { return <Suspense fallback={<div role="status">Loading sentiment</div>}><Dashboard /></Suspense>; }
