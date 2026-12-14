'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleMeetFeedback } from './GoogleMeetFeedback';
import { useOrganization } from '@/context/OrganizationContext';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CircleCheck,
  Sparkles,
  AlertTriangle,
  ClipboardCheck,
  Download,
  Percent,
  Inbox,
  type LucideIcon,
} from 'lucide-react';
import { ShellIcon } from '@/components/shell/ShellIcon';
import api from '@/lib/api';
import { SentimentPanel } from '@/components/admin/SentimentPanel';
import { RevenuePanel } from '@/components/admin/RevenuePanel';
import { RangePills, type ExpertRange } from '@/components/admin/RangePills';
import '@/app/admin/admin.css';
import styles from './dashboard.module.css';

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

const SUMMARY_CARD_LABELS = ['High-severity posts', 'Pending review', 'Smart Flow imports', 'Approval rate'];
const SUMMARY_ICONS = [AlertTriangle, ClipboardCheck, Download, Percent];

const SEVERITY_LABEL: Record<string, string> = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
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
    <div className={`${styles.dashboard} dash__stack`}>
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
          <div className={styles.sentiment}>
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
  icon: Icon,
  value,
  meta,
  metaTone = 'muted',
  valueTone,
  action,
}: {
  label: string;
  icon: LucideIcon;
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
      <span className="figure-cell__label"><Icon size={18} aria-hidden="true" />{label}</span>
      <span className={valueClass}>{value}</span>
      <span className={metaClass}>{metaTone === 'ok' && <CircleCheck size={14} aria-hidden="true" />}{meta}</span>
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
  const [expanded, setExpanded] = useState(false);
  const isLong = (summary?.length ?? 0) > 500 || (summary?.split('\n').length ?? 0) > 5;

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
          <p id="briefing-text" className={`briefing__text${isLong && !expanded ? ' briefing__text--preview' : ''}`}>{summary}</p>
          {isLong && (
            <button type="button" className="text-link" aria-expanded={expanded} aria-controls="briefing-text" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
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

function NeedsAttentionPanel({ posts, rangeDays, pending, confirmed }: { posts: TopSeverePost[]; rangeDays: number; pending?: number; confirmed: boolean }) {
  const router = useRouter();

  if (posts.length === 0) {
    return (
      <div className="attention-empty">
        {confirmed && <CircleCheck className="attention-empty__icon" aria-hidden="true" />}
        <div className="attention-empty__copy">
          <p className="attention-empty__title">
            {confirmed ? (pending === 0 ? 'You’re all caught up' : 'No high-severity posts') : 'Last known attention data'}
          </p>
          <p className="attention-empty__note">
            {confirmed ? `No high-severity posts in the last ${rangeDays} days.` : 'Waiting for a successful refresh to confirm the current state.'}
          </p>
          {typeof pending === 'number' && pending > 0 && (
            <button type="button" className="text-link" onClick={() => router.push('/admin/autopilot')}>Review queue →</button>
          )}
        </div>
        {confirmed && <span className="attention-empty__art" aria-hidden="true"><Inbox /><CircleCheck /></span>}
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
    <div className="table-scroll" role="region" aria-label="Customers to watch table" tabIndex={0}>
      <table className="data-table">
        <caption className="sr-only">Customers to watch, ordered by severity</caption>
        <thead>
          <tr>
            <th scope="col">Customer</th>
            <th scope="col">Top post</th>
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
                <td className="watch-post">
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

  const rangeDays = RANGE_DAYS[stats?.range ?? range];
  const briefing = organization?.weekly_briefing;
  const loadFailed = stats === null;
  const highSeverityCount = Array.isArray(stats?.topSeverePosts) ? stats.topSeverePosts.length : null;
  const autopilot = stats?.autopilot;
  const confirmed = !loading && !error;
  const pending = autopilot?.pending;
  const approvalRate = autopilot?.approvalRate;
  const decisionDetails = typeof autopilot?.approved === 'number' && typeof autopilot?.rejected === 'number'
    ? `${autopilot.approved} approved · ${autopilot.rejected} rejected`
    : 'Decision counts unavailable';

  return (
    <div className={`${styles.dashboard} dash__stack`}>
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
          {SUMMARY_CARD_LABELS.map((label, i) => (
            <FigureCell key={label} label={label} icon={SUMMARY_ICONS[i]} value="n/a" meta="Couldn't load" valueTone="muted" />
          ))}
        </div>
      ) : (
        <div className="metrics">
          <FigureCell
            label="High-severity posts"
            icon={AlertTriangle}
            value={highSeverityCount === null ? 'n/a' : highSeverityCountLabel(highSeverityCount)}
            meta={highSeverityCount === null ? 'Data unavailable' : !confirmed ? 'Last known data' : highSeverityCount === 0 ? 'Nothing urgent' : `High-severity in the last ${rangeDays} days`}
            metaTone={confirmed && highSeverityCount === 0 ? 'ok' : 'muted'}
            valueTone={highSeverityCount !== null && highSeverityCount > 0 ? 'danger' : undefined}
          />
          <FigureCell
            label="Pending review"
            icon={ClipboardCheck}
            value={typeof pending === 'number' ? String(pending) : 'n/a'}
            meta={typeof pending !== 'number' ? 'Data unavailable' : !confirmed ? 'Last known data' : pending === 0 ? 'Queue is clear' : 'Waiting for your action'}
            metaTone={confirmed && pending === 0 ? 'ok' : pending ? 'warn' : 'muted'}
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
            label="Smart Flow imports"
            icon={Download}
            value={typeof autopilot?.ingested === 'number' ? String(autopilot.ingested) : 'n/a'}
            meta={decisionDetails}
          />
          <FigureCell
            label="Approval rate"
            icon={Percent}
            value={approvalRate === undefined ? 'n/a' : approvalRateLabel(approvalRate)}
            meta={
              approvalRate === undefined ? 'Data unavailable' : approvalRate === null
                ? `No decisions yet · ${decisionDetails}`
                : decisionDetails
            }
            valueTone={approvalRate == null ? 'muted' : undefined}
          />
        </div>
      )}

      {/* Two-column: attention + customers | briefing + sentiment; revenue below */}
      <div className="dash__columns">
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
          {loadFailed ? <LoadFailedNote /> : highSeverityCount === null ? (
            <p className="state-empty__note">High-severity data unavailable</p>
          ) : (
            <NeedsAttentionPanel posts={stats?.topSeverePosts ?? []} rangeDays={rangeDays} pending={pending} confirmed={confirmed} />
          )}
        </section>

        <BriefingPanel
          summary={briefing?.summary ?? null}
          briefingRange={briefing?.range}
          generatedAt={briefing?.generated_at}
        />

        <section className="dash-section" aria-labelledby="customers-title">
          <div className="section-head section-head--stack">
            <h2 className="section-title" id="customers-title">Customers to watch</h2>
            <p className="section-sub">End users with the most severe posts</p>
          </div>
          {loadFailed ? (
            <LoadFailedNote />
          ) : (
            Array.isArray(stats?.customersToWatch) ? (
              <CustomersToWatchPanel customers={stats.customersToWatch} />
            ) : (
              <p className="state-empty__note">Customer data unavailable</p>
            )
          )}
        </section>
        <SentimentPanel key={organization?.id} />
        <RevenuePanel />
      </div>
    </div>
  );
}
