'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Info,
  Wallet,
  Lock,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import api from '@/lib/api';
import { formatMrr } from '@/lib/format-mrr';
import { UpgradeDialog } from '@/components/UpgradeDialog';
import '@/app/admin/admin.css';

/* ======================================================
   Types
====================================================== */

export interface RevenueOverview {
  locked?: boolean;
  totalMrr?: number;
  accountsWithMrr?: number;
  coverage?: { customersWithMrr: number; customersTotal: number };
  byPlan?: Record<string, number>;
  mrrWithHighSeverity?: number;
  topPostsByMrr?: Array<{
    postId: string;
    title: string;
    mrr: number;
    customerCount: number;
    customersWithMrr: number;
  }>;
  currency?: string;
}

/* ======================================================
   Small helpers (exported for tests)
====================================================== */

/** Coverage tile sentence: "38 of 120". */
export function coverageLabel(coverage?: { customersWithMrr: number; customersTotal: number }): string {
  if (!coverage) return 'n/a';
  return `${coverage.customersWithMrr} of ${coverage.customersTotal}`;
}

/** Top-post row sub-line: "$1,200/mo (2 of 5 customers)". */
export function topPostMeta(
  p: { mrr: number; customerCount: number; customersWithMrr: number },
  currency: string
): string {
  return `${formatMrr(p.mrr, currency)}/mo (${p.customersWithMrr} of ${p.customerCount} customers)`;
}

/* ======================================================
   Panel
====================================================== */

/**
 * Known-MRR panel for the Expert view. Fetches GET /api/dashboard/revenue
 * in its OWN effect, separately from expert-stats: it only mounts after the
 * dashboard has painted, so a slow or failing revenue call can never blank
 * the dashboard or hurt LCP. States: loading skeleton, failed (neutral),
 * locked (upgrade prompt, no numbers), empty (setup link), data.
 */
export function RevenuePanel() {
  const router = useRouter();
  const [data, setData] = useState<RevenueOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/api/dashboard/revenue')
      .then((res) => {
        if (cancelled) return;
        setData(res.data?.data ?? res.data);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const currency = data?.currency || 'USD';
  const locked = data?.locked === true;
  const coverage = data?.coverage;
  const hasRevenueData = (coverage?.customersWithMrr ?? 0) > 0;
  const coveragePct =
    coverage && coverage.customersTotal > 0
      ? Math.round((coverage.customersWithMrr / coverage.customersTotal) * 100)
      : 0;
  const byPlan = Object.entries(data?.byPlan || {}).sort((a, b) => b[1] - a[1]);
  const topPosts = data?.topPostsByMrr || [];
  const showHero = !loading && !failed && !locked && hasRevenueData;
  const planTone = (i: number) => (i < 7 ? `revenue__seg-${i + 1}` : 'revenue__seg-more');

  return (
    <section className="revenue" aria-labelledby="revenue-title">
      <div className="revenue__head">
        <div>
          <h2 className="revenue__title" id="revenue-title"><Wallet size={18} aria-hidden="true" />Revenue</h2>
          <p className="revenue__sub">Known MRR across customers, plans and top posts</p>
        </div>
        {loading && (
          <div className="revenue__total" aria-hidden="true">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="h-7 w-28 rounded" />
          </div>
        )}
        {showHero && (
          <div className="revenue__total">
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0} className="revenue__total-label">
                    Known MRR
                    <Info className="h-3 w-3" aria-hidden="true" />
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-[220px] text-xs">
                  Only customers with revenue data. Anonymous voters are not included.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <span className="revenue__total-value num">
              {formatMrr(data?.totalMrr ?? 0, currency)}
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="revenue__body" aria-hidden="true">
          <div className="revenue__row">
            <Skeleton className="h-4 w-56 rounded" />
            <Skeleton className="h-5 w-20 rounded" />
          </div>
          <div className="revenue__facts">
            <div className="revenue__fact">
              <Skeleton className="h-3 w-8 rounded" />
              <Skeleton className="h-6 w-24 rounded" />
            </div>
            <div className="revenue__fact">
              <Skeleton className="h-3 w-16 rounded" />
              <Skeleton className="h-6 w-16 rounded" />
            </div>
          </div>
          <div className="revenue__mix">
            <Skeleton className="h-3 w-24 rounded" />
            <Skeleton className="h-2 w-full rounded" />
            <Skeleton className="h-3 w-44 rounded" />
          </div>
          <Skeleton className="h-16 w-full rounded" />
        </div>
      ) : failed ? (
        <div className="revenue__body">
          <div className="state-empty">
            <p className="state-empty__title">Couldn&apos;t load</p>
          </div>
        </div>
      ) : locked ? (
        <div className="revenue__body">
          <div className="state-empty">
            <div className="flex items-center gap-2 mb-1">
              <Lock className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <p className="state-empty__title">Revenue insights</p>
            </div>
            <p className="state-empty__note">
              Upgrade to Starter or Pro to use this feature.
            </p>
            <Button size="sm" className="gap-1.5 mt-3" onClick={() => setDialogOpen(true)}>
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Upgrade
            </Button>
            <UpgradeDialog
              open={dialogOpen}
              onOpenChange={setDialogOpen}
              featureName="Revenue insights"
            />
          </div>
        </div>
      ) : !hasRevenueData ? (
        <div className="revenue__body">
          <div className="revenue__empty">
            <p className="revenue__empty-title">No revenue data yet</p>
            <p className="revenue__empty-note">
              Send an MRR field with identify() so customers with revenue can
              be counted. Pick the field keys in Revenue data settings.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="revenue__setup"
              onClick={() => router.push('/admin/organization?tab=revenue#revenue-data')}
            >
              Set up revenue data
            </Button>
          </div>
        </div>
      ) : (
        <div className="revenue__body">
          <div className="revenue__row">
            <span className="revenue__label">
              MRR with open high-severity feedback
            </span>
            <span className="revenue__value num">
              {formatMrr(data?.mrrWithHighSeverity ?? 0, currency)}
            </span>
          </div>

          <div className="revenue__facts">
            <div className="revenue__fact">
              <span className="revenue__fact-label">ARR</span>
              <span className="revenue__fact-value num">
                {formatMrr((data?.totalMrr ?? 0) * 12, currency)}
              </span>
              <span className="revenue__fact-note">Known MRR × 12</span>
            </div>
            <div className="revenue__fact">
              <span className="revenue__fact-label">Coverage</span>
              <span className="revenue__fact-value num">
                {coverageLabel(coverage)}
              </span>
              <span className="revenue__fact-note">
                {coveragePct}% of customers have revenue data
              </span>
            </div>
          </div>

          {byPlan.length > 0 && (
            <div className="revenue__mix">
              <p className="revenue__mix-title">MRR by plan</p>
              <div className="revenue__bar" aria-hidden="true">
                {byPlan.map(([plan, value], i) => (
                  <span
                    key={plan}
                    className={`revenue__seg ${planTone(i)}`}
                    style={{ flexGrow: Math.max(value, 0), flexBasis: 0 }}
                  />
                ))}
              </div>
              <ul className="revenue__legend">
                {byPlan.map(([plan, value], i) => (
                  <li key={plan}>
                    <span
                      className={`revenue__swatch ${planTone(i)}`}
                      aria-hidden="true"
                    />
                    <span className="revenue__legend-name">{plan}</span>
                    <span className="revenue__legend-value num">
                      {formatMrr(value, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {topPosts.length > 0 && (
            <div className="revenue__posts">
              <p className="revenue__mix-title">Top posts by MRR</p>
              <ul className="revenue__post-list">
                {topPosts.map((p) => (
                  <li key={p.postId}>
                    <button
                      type="button"
                      onClick={() => router.push(`/admin/feedback?post=${p.postId}`)}
                      className="revenue__post-row"
                    >
                      <span className="revenue__post-title">
                        {p.title}
                        <span className="revenue__post-meta">
                          {topPostMeta(p, currency)}
                        </span>
                      </span>
                      <ChevronRight className="revenue__post-go h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Button
            variant="outline"
            className="revenue__action"
            onClick={() => router.push('/admin/feedback')}
          >
            View feedback
          </Button>
        </div>
      )}
    </section>
  );
}
