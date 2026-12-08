'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleMeetFeedback } from './GoogleMeetFeedback';
import { useOrganization } from '@/context/OrganizationContext';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CircleCheck,
  Sparkles,
} from 'lucide-react';
import { ShellIcon } from '@/components/shell/ShellIcon';
import api from '@/lib/api';
import { RevenuePanel } from '@/components/admin/RevenuePanel';
import { RangePills, type ExpertRange } from '@/components/admin/RangePills';
import '@/app/admin/admin.css';

export { RangePills };
export type { ExpertRange };

/* ======================================================
   Types
====================================================== */

interface TopSeverePost {
  id: string;
  title: string;
  severity: string;
  upvotes: number;
  comment_count: number;
  board_id: string;
  created_at: string;
}

interface ClassificationTrend {
  classification: string;
  thisPeriodCount: number;
  lastPeriodCount: number;
  delta: number;
  direction: 'up' | 'down' | 'flat';
}

interface AutopilotStats {
  ingested: number;
  approved: number;
  rejected: number;
  pending: number;
  approvalRate: number | null;
  byPlatform: Record<string, number>;
  byStatus: Record<string, number>;
}

interface CustomerToWatch {
  userId: string;
  userName: string | null;
  userEmail: string | null;
  userExternalId: string | null;
  postId: string;
  postTitle: string;
  severity: string;
  upvotes: number;
  comment_count: number;
}

interface ExpertStats {
  range: ExpertRange;
  topSeverePosts: TopSeverePost[];
  classificationTrends: ClassificationTrend[];
  autopilot: AutopilotStats;
  customersToWatch: CustomerToWatch[];
  cached?: boolean;
}

/* ======================================================
   Constants
====================================================== */

const RANGE_DAYS: Record<ExpertRange, number> = { '7d': 7, '30d': 30, '90d': 90 };

const SUMMARY_CARD_LABELS = ['High-severity posts', 'Pending review', 'Ingested by Smartflow', 'Approval rate'];

const SEVERITY_LABEL: Record<string, string> = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
};

const EMPTY_AUTOPILOT: AutopilotStats = {
  ingested: 0,
  approved: 0,
  rejected: 0,
  pending: 0,
  approvalRate: null,
  byPlatform: {},
  byStatus: {},
};

/* ======================================================
   Small helpers
====================================================== */

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

/**
 * Format an ISO timestamp as an explicit UTC date, never local time.
 * e.g. "Oct 14, 09:00 UTC". Returns null when the input is missing or invalid.
 */
export function formatGeneratedAt(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(date);
  return `${formatted} UTC`;
}

/**
 * Briefing caption. Built ONLY from the briefing's own stored range and
 * generated_at — never from the selected 7d/30d/90d range. Missing parts
 * are omitted; an empty string means no caption.
 */
export function buildBriefingCaption(range?: string | null, generatedAt?: string | null): string {
  const parts: string[] = [];
  if (range === '7d') parts.push('Last 7 days, updated daily');
  const generated = formatGeneratedAt(generatedAt);
  if (generated) parts.push(`Generated ${generated}`);
  return parts.join(', ');
}

/**
 * High-severity post count for the summary card. The API caps the list at 5,
 * so 5 or more renders as "5+".
 */
export function highSeverityCountLabel(count: number): string {
  return count >= 5 ? '5+' : String(count);
}

/** Approval rate display: null (no decisions yet) renders as "n/a". */
export function approvalRateLabel(rate: number | null): string {
  return rate === null ? 'n/a' : `${rate}%`;
}

function SeverityLabel({ severity }: { severity?: string | null }) {
  if (!severity) {
    return <span className="sev sev--none">–</span>;
  }
  const label = SEVERITY_LABEL[severity] ?? severity;
  return (
    <span className={`sev sev--${severity}`}>
      <span className="sev__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

/* ======================================================
   Skeleton
====================================================== */

function ExpertSkeleton() {
  return (
    <div className="dash__stack">
      <div className="metrics" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="figure-cell">
            <Skeleton className="h-3 w-24 rounded" />
            <Skeleton className="h-7 w-16 rounded" />
            <Skeleton className="h-3 w-28 rounded" />
          </div>
        ))}
      </div>
      <div className="dash__columns" aria-hidden="true">
        <div className="dash__main">
          <section className="dash-section">
            <div className="section-head"><Skeleton className="h-4 w-40 rounded" /></div>
            <div className="skeleton-stack">
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          </section>
          <section className="dash-section">
            <div className="section-head"><Skeleton className="h-4 w-44 rounded" /></div>
            <div className="skeleton-stack">
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          </section>
        </div>
        <div className="dash__rail">
          <div className="briefing">
            <Skeleton className="h-4 w-28 rounded" />
            <Skeleton className="h-20 w-full rounded" />
          </div>
          <div className="revenue">
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-20 w-full rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   Figure strip — four stats, hairline parted
====================================================== */

function FigureCell({
  label,
  value,
  meta,
  metaTone = 'muted',
  valueTone,
  action,
}: {
  label: string;
  value: string;
  meta: string;
  metaTone?: 'muted' | 'ok' | 'warn';
  valueTone?: 'danger' | 'muted';
  action?: ReactNode;
}) {
  const metaClass =
    metaTone === 'ok' ? 'figure-cell__meta is-ok' : metaTone === 'warn' ? 'figure-cell__meta is-warn' : 'figure-cell__meta';
  const valueClass = valueTone === 'danger' ? 'figure-cell__value num is-error' : valueTone === 'muted' ? 'figure-cell__value num is-muted' : 'figure-cell__value num';
  return (
    <div className="figure-cell">
      <span className="figure-cell__label">{label}</span>
      <span className={valueClass}>{value}</span>
      <span className={metaClass}>{meta}</span>
      {action ? <span className="figure-cell__action">{action}</span> : null}
    </div>
  );
}

/* ======================================================
   Briefing — quiet well
====================================================== */

function BriefingPanel({ summary, briefingRange, generatedAt }: {
  summary: string | null;
  briefingRange?: string | null;
  generatedAt?: string | null;
}) {
  const caption = buildBriefingCaption(briefingRange, generatedAt);

  return (
    <section className="briefing" aria-labelledby="briefing-title">
      <div className="briefing__head">
        <ShellIcon icon={Sparkles} className="briefing__icon" />
        <h2 className="briefing__title" id="briefing-title">AI briefing</h2>
      </div>
      {!summary ? (
        <div className="briefing__empty">
          <p className="briefing__empty-title">No briefing yet</p>
          <p className="briefing__empty-note">
            Your first briefing will appear after the next daily run.
          </p>
        </div>
      ) : (
        <>
          <p className="briefing__text">{summary}</p>
          {caption && <span className="briefing__caption">{caption}</span>}
        </>
      )}
    </section>
  );
}

/* Neutral placeholder shown in place of good-news empty states when the request failed */
function LoadFailedNote() {
  return (
    <div className="state-empty">
      <p className="state-empty__title">Couldn&apos;t load data</p>
    </div>
  );
}

/* ======================================================
   Needs-attention queue — the signature object
====================================================== */

function NeedsAttentionPanel({ posts, rangeDays }: { posts: TopSeverePost[]; rangeDays: number }) {
  const router = useRouter();

  if (posts.length === 0) {
    return (
      <div className="attention-empty">
        <CircleCheck className="attention-empty__icon" aria-hidden="true" />
        <span className="attention-empty__title">All clear</span>
        <span className="attention-empty__note">
          No high-severity posts in the last {rangeDays} days.
        </span>
      </div>
    );
  }

  return (
    <ul className="attention-list">
      {posts.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => router.push(`/admin/feedback?post=${p.id}`)}
            className="attention-row"
          >
            <SeverityLabel severity={p.severity} />
            <span className="attention-row__title">{p.title}</span>
            <span className="attention-row__count num">
              <span className="visually-hidden">engagements </span>
              {p.upvotes + p.comment_count}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ======================================================
   Customers to watch — data table
====================================================== */

function CustomersToWatchPanel({ customers }: { customers: CustomerToWatch[] }) {
  const router = useRouter();

  if (customers.length === 0) {
    return (
      <div className="state-empty">
        <p className="state-empty__title">No customers to watch</p>
        <p className="state-empty__note">
          End users with high-severity posts will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Customer</th>
            <th scope="col" className="hidden sm:table-cell">Top post</th>
            <th scope="col">Severity</th>
            <th scope="col" className="num">Engagement</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => {
            const name = c.userName || c.userEmail || c.userExternalId || 'Anonymous';
            return (
              <tr key={c.userId}>
                <td>
                  <button
                    type="button"
                    onClick={() => router.push('/admin/users')}
                    className="link-quiet watch-customer"
                  >
                    <span className="watch-avatar">
                      {getInitials(name)}
                    </span>
                    <span className="watch-name">{name}</span>
                  </button>
                </td>
                <td className="hidden sm:table-cell watch-post">
                  {c.postTitle}
                </td>
                <td>
                  <SeverityLabel severity={c.severity} />
                </td>
                <td className="num watch-engagement">
                  {c.upvotes + c.comment_count}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ======================================================
   Expert View — main component
====================================================== */

interface ExpertViewProps {
  organizationId?: string;
  /* Controlled mode: range lives in the page header (RangePills).
     Omitted props keep the legacy standalone behavior (internal toolbar). */
  range?: ExpertRange;
  onRangeChange?: (r: ExpertRange) => void;
}

export function ExpertView({
  organizationId,
  range: rangeProp,
  onRangeChange,
}: ExpertViewProps) {
  const { organization, organizationRole } = useOrganization();
  const router = useRouter();
  const [internalRange, setInternalRange] = useState<ExpertRange>('30d');
  const controlled = rangeProp !== undefined;
  const range = rangeProp ?? internalRange;
  const [stats, setStats] = useState<ExpertStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setRange = (r: ExpertRange) => {
    if (controlled) onRangeChange?.(r);
    else setInternalRange(r);
  };

  const load = async (r: ExpertRange) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/dashboard/expert-stats', { params: { range: r } });
      setStats(res.data?.data || res.data);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to load expert stats');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  if (loading && !stats) {
    return <ExpertSkeleton />;
  }

  const rangeDays = RANGE_DAYS[range];
  const briefing = organization?.weekly_briefing;
  const loadFailed = stats === null;
  const highSeverityCount = stats?.topSeverePosts?.length ?? 0;
  const autopilot = stats?.autopilot ?? EMPTY_AUTOPILOT;

  return (
    <div className="dash__stack">
      {!controlled && (
        <div className="flex items-center justify-between gap-3 shrink-0">
          <RangePills range={range} onChange={setRange} />
        </div>
      )}

      {error && (
        <p className="state-error" role="alert">
          Stats failed to refresh. Showing the last known data if available.
          {error ? ` (${error})` : ""}
        </p>
      )}

      {/* KPI strip — scan first */}
      {loadFailed ? (
        <div className="metrics">
          {SUMMARY_CARD_LABELS.map((label) => (
            <FigureCell key={label} label={label} value="n/a" meta="Couldn't load" valueTone="muted" />
          ))}
        </div>
      ) : (
        <div className="metrics">
          <FigureCell
            label="High-severity posts"
            value={highSeverityCountLabel(highSeverityCount)}
            meta={highSeverityCount === 0 ? 'Nothing urgent' : `High-severity in the last ${rangeDays} days`}
            metaTone={highSeverityCount === 0 ? 'ok' : 'muted'}
            valueTone={highSeverityCount > 0 ? 'danger' : undefined}
          />
          <FigureCell
            label="Pending review"
            value={String(autopilot.pending)}
            meta={autopilot.pending === 0 ? 'Queue is clear' : 'Waiting for your action'}
            metaTone={autopilot.pending === 0 ? 'ok' : 'warn'}
            action={
              <button
                type="button"
                className="metric-link"
                onClick={() => router.push('/admin/autopilot')}
              >
                Review queue →
              </button>
            }
          />
          <FigureCell
            label="Ingested by Smartflow"
            value={String(autopilot.ingested)}
            meta={`${autopilot.approved} approved · ${autopilot.rejected} rejected`}
          />
          <FigureCell
            label="Approval rate"
            value={approvalRateLabel(autopilot.approvalRate)}
            meta={
              autopilot.approvalRate === null
                ? 'No decisions yet'
                : `${autopilot.approved} approved, ${autopilot.rejected} rejected`
            }
            valueTone={autopilot.approvalRate === null ? 'muted' : undefined}
          />
        </div>
      )}

      {/* Two-column: attention + customers | briefing + revenue */}
      <div className="dash__columns">
        <div className="dash__main">
          <section className="dash-section" aria-labelledby="attention-title">
            <div className="section-head">
              <h2 className="section-title" id="attention-title">Needs attention</h2>
              <button
                type="button"
                className="text-link"
                onClick={() => router.push('/admin/feedback')}
              >
                View all feedback
              </button>
            </div>
            {organization?.id && ['admin', 'owner'].includes(organizationRole || '') && (
              <GoogleMeetFeedback key={organization.id} orgId={organization.id} />
            )}
            {loadFailed ? (
              <LoadFailedNote />
            ) : (
              <NeedsAttentionPanel posts={stats?.topSeverePosts || []} rangeDays={rangeDays} />
            )}
          </section>

          <section className="dash-section" aria-labelledby="customers-title">
            <div className="section-head section-head--stack">
              <h2 className="section-title" id="customers-title">Customers to watch</h2>
              <p className="section-sub">End users with the most severe posts</p>
            </div>
            {loadFailed ? (
              <LoadFailedNote />
            ) : (
              <CustomersToWatchPanel customers={stats?.customersToWatch || []} />
            )}
          </section>
        </div>

        <div className="dash__rail">
          <BriefingPanel
            summary={briefing?.summary ?? null}
            briefingRange={briefing?.range}
            generatedAt={briefing?.generated_at}
          />
          <RevenuePanel />
        </div>
      </div>
    </div>
  );
}
