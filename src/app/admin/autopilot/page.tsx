'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PaidFeatureGate } from '@/components/PaidFeatureGate';
import { useOrganization } from '@/context/OrganizationContext';
import { useToast } from '@/hooks/use-toast';
import { isPlanUpgradeRequired } from '@/lib/api';
import { resolvePlan } from '@/config/plans';
import api from '@/lib/api';
import { boardService, type Board } from '@/services/boardService';
import {
  autopilotService,
  type AutopilotSuggestion,
  type AutopilotSuggestionStatus,
  type AutopilotSettings,
} from '@/services/autopilotService';
import { intercomService } from '@/services/intercomService';
import { discordService } from '@/services/discordService';
import { slackService } from '@/services/slackService';
import { githubService } from '@/services/githubService';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Check,
  Loader2,
  X,
  ExternalLink,
  Plus,
  Zap,
} from 'lucide-react';
import { WIDE_CONTAINER } from '@/lib/layout-constants';
import { INTEGRATION_BRAND_COLORS, type IntegrationProvider } from '@/components/admin/integration-brands';
import { IntercomUnderReviewNotice, SmartFlowSourceTile } from '@/components/admin/IntegrationCard';
import { GoogleMeetSpeakerReview } from '@/components/admin/GoogleMeetSpeakerReview';
import { GoogleMeetPilot, useGoogleMeetConnection } from '@/components/admin/GoogleMeetPilot';
import { Skeleton } from '@/components/ui/skeleton';

type StatusFilter = AutopilotSuggestionStatus | 'all';

// Where Zapier opens the Faddy app; empty until the listing is live.
const ZAPIER_APP_URL = process.env.NEXT_PUBLIC_ZAPIER_APP_URL || '';

const TAB_LIST: { key: StatusFilter; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

const SOURCE_FILTERS = [
  { key: 'all', label: 'All sources' },
  { key: 'discord', label: 'Discord' },
  { key: 'github', label: 'GitHub' },
  { key: 'intercom', label: 'Intercom' },
  { key: 'slack', label: 'Slack' },
  { key: 'google_meet', label: 'Google Meet' },
  { key: 'zapier', label: 'Zapier' },
  { key: 'manual', label: 'Manual' },
];

const SOURCE_DOT: Record<string, string> = {
  intercom: 'bg-indigo-500',
  github: 'bg-slate-500',
  discord: 'bg-violet-500',
};

const EMPTY_MESSAGES: Record<StatusFilter, { bold: string; muted: string }> = {
  pending: { bold: 'Nothing pending', muted: 'Submit text on the left to get started.' },
  approved: { bold: 'Nothing approved yet', muted: 'Approved drafts will show up here.' },
  rejected: { bold: 'Nothing dismissed yet', muted: 'Dismissed drafts will show up here.' },
  all: { bold: 'No suggestions yet', muted: 'Submit text on the left to get started.' },
};

const INTEGRATION_PROVIDERS: {
  key: IntegrationProvider;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  startConnect: (orgId: string) => void;
}[] = [
  {
    key: 'discord',
    name: 'Discord',
    icon: ({ className }) => <img src="/images/icons/discord.svg" alt="Discord" className={className} />,
    startConnect: (orgId) => discordService.startConnect(orgId),
  },
  {
    key: 'intercom',
    name: 'Intercom',
    icon: ({ className }) => <img src="/images/icons/intercom.svg" alt="Intercom" className={className} />,
    startConnect: (orgId) => intercomService.startConnect(orgId),
  },
  {
    key: 'slack',
    name: 'Slack',
    icon: ({ className }) => <img src="/images/icons/slack-new.svg" alt="Slack" className={className} />,
    startConnect: (orgId) => slackService.startConnect(orgId),
  },
  {
    key: 'github',
    name: 'GitHub',
    icon: ({ className }) => (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
      </svg>
    ),
    startConnect: (orgId) => githubService.startConnect(orgId),
  },
  {
    key: 'zapier',
    name: 'Zapier',
    icon: ({ className }) => (
      <Zap className={className} style={{ color: INTEGRATION_BRAND_COLORS.zapier }} />
    ),
    // Same flow as the integrations page: open the Zapier listing (or the
    // API keys page as the manual fallback) in a new tab.
    startConnect: () => {
      window.open(ZAPIER_APP_URL || '/admin/api-keys', '_blank', 'noopener,noreferrer');
    },
  },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// Mirrors the main view's frame (header + queue column + submit card) so the
// skeleton doesn't shift layout when the real view resolves.
function SmartflowSkeleton() {
  return (
    <div
      data-testid="smartflow-loading"
      className={`${WIDE_CONTAINER} h-full flex flex-col py-6 bg-background`}
    >
      <header className="shrink-0 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-2 h-4 w-64" />
          </div>
          <Skeleton className="h-8 w-32 rounded-md" />
        </div>
      </header>
      <div className="flex-1 min-h-0 grid grid-cols-[1.5fr_1fr] gap-6 items-start overflow-hidden">
        <section className="max-h-[calc(100vh-10rem)]">
          <div className="flex items-center gap-4 border-b border-border pb-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="mt-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 py-4">
                <Skeleton className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="mt-2 h-4 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-1/2" />
                  <Skeleton className="mt-3 h-8 w-[200px] rounded-lg" />
                </div>
                <Skeleton className="h-4 w-16 shrink-0" />
              </div>
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-4 rounded-xl border bg-card p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-[120px] w-full rounded-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-9 flex-1 rounded-lg" />
            <Skeleton className="h-9 flex-1 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-full rounded-md" />
        </section>
      </div>
    </div>
  );
}

function AutopilotPageInner() {
  const { organization, organizationRole, loading: orgLoading } = useOrganization();
  const { toast } = useToast();
  const orgId = organization?.id;

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [loadedSuggestions, setSuggestions] = useState<AutopilotSuggestion[]>([]);
  const suggestions = loadedSuggestions.filter(suggestion => suggestion.organization_id === orgId);
  const { status: meetStatus, loading: meetLoading, connectionError: meetError, onChange: updateMeetStatus } =
    useGoogleMeetConnection(['admin', 'owner'].includes(organizationRole || '') ? orgId : undefined);
  const [loadingList, setLoadingList] = useState(true);

  const [boards, setBoards] = useState<Board[]>([]);
  const [approveBoardById, setApproveBoardById] = useState<Record<string, string>>({});
  const [actionId, setActionId] = useState<string | null>(null);
  const [connectedProviders, setConnectedProviders] = useState<Set<IntegrationProvider>>(new Set());
  const [loadingIntegrations, setLoadingIntegrations] = useState(true);
  const [integrationsError, setIntegrationsError] = useState<string | null>(null);

  const currentPlan = resolvePlan(organization);

  const [rawText, setRawText] = useState('');
  const [rawEmail, setRawEmail] = useState('');
  const [rawBoardId, setRawBoardId] = useState('');
  const [meetApprovalUsers, setMeetApprovalUsers] = useState<Record<string, string>>({});
  const [trackedUsers, setTrackedUsers] = useState<{ id: string; display_name: string | null; email: string | null }[]>([]);
  const [submittingRaw, setSubmittingRaw] = useState(false);

  const loadSuggestions = useCallback(async () => {
    if (!orgId) return;
    setLoadingList(true);
    try {
      const res = await autopilotService.listSuggestions(orgId, 'all');
      setSuggestions(res.data?.suggestions || []);
    } catch (err: any) {
      if (!isPlanUpgradeRequired(err)) {
        toast({
          title: 'Failed to load suggestions',
          description: err?.response?.data?.message || err.message,
          variant: 'destructive',
        });
      }
    } finally {
      setLoadingList(false);
    }
  }, [orgId, toast]);

  useEffect(() => {
    if (meetStatus?.history_import_status === 'completed' || meetStatus?.history_import_status === 'failed') {
      void loadSuggestions();
    }
  }, [meetStatus?.history_import_status, loadSuggestions]);

  const sourceSuggestions = sourceFilter === 'all'
    ? suggestions
    : suggestions.filter((s) => (s.source_platform || s.source || 'manual') === sourceFilter);
  const filteredSuggestions = statusFilter === 'all'
    ? sourceSuggestions
    : sourceSuggestions.filter((s) => s.status === statusFilter);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  useEffect(() => {
    (async () => {
      try {
        const res = await boardService.getAllBoards();
        setBoards(res.data?.boards || []);
      } catch {
        // Boards needed only for approve — non-fatal
      }
    })();
  }, []);

  const checkIntegrations = useCallback(async () => {
    if (!orgId) return;
    setLoadingIntegrations(true);
    setIntegrationsError(null);
    try {
      const [intercomRes, discordRes, slackRes, githubRes] = await Promise.all([
        intercomService.getStatus(orgId).catch(() => null),
        discordService.getStatus(orgId).catch(() => null),
        slackService.getStatus(orgId).catch(() => null),
        githubService.getStatus(orgId).catch(() => null),
      ]);
      if (!intercomRes && !discordRes && !slackRes && !githubRes) {
        // Every request failed — that is an outage, not "nothing connected"
        setIntegrationsError("Couldn't check your connected integrations. Please try again.");
        return;
      }
      const connected = new Set<IntegrationProvider>();
      if (intercomRes?.data?.status === 'active') connected.add('intercom');
      if (discordRes?.data?.status === 'active') connected.add('discord');
      if (slackRes?.data?.status === 'active') connected.add('slack');
      if (githubRes?.data?.status === 'active') connected.add('github');
      setConnectedProviders(connected);
    } catch {
      setIntegrationsError("Couldn't check your connected integrations. Please try again.");
    } finally {
      setLoadingIntegrations(false);
    }
  }, [orgId]);

  useEffect(() => {
    checkIntegrations();
  }, [checkIntegrations]);

  // Fetch email suggestions for the manual submission
  useEffect(() => {
    if (!orgId) return;
    (async () => {
      try {
        const billingPeriod = new Date().toISOString().slice(0, 7);
        const res = await api.get(`/api/organizations/${orgId}/tracked-users`, {
          params: { billing_period: billingPeriod, limit: 100 },
        });
        const users = res.data?.data?.users || res.data?.users || [];
        setTrackedUsers(users);
      } catch {
        // Non-fatal
      }
    })();
  }, [orgId]);

  const handleApprove = async (suggestion: AutopilotSuggestion, attach = false) => {
    if (!orgId) return;
    const boardId = approveBoardById[suggestion.id];
    if (!attach && !boardId) {
      toast({
        title: 'Select a board',
        description: 'Choose which board to publish this suggestion to.',
        variant: 'destructive',
      });
      return;
    }
    setActionId(suggestion.id);
    try {
      if (attach && suggestion.possible_duplicate_post_id) {
        const args = [orgId, suggestion.id, suggestion.possible_duplicate_post_id] as const;
        const override = meetApprovalUsers[suggestion.id];
        if (override) await autopilotService.attach(...args, override);
        else await autopilotService.attach(...args);
      } else {
        const args = [orgId, suggestion.id, boardId] as const;
        const override = meetApprovalUsers[suggestion.id];
        if (override) await autopilotService.approve(...args, override);
        else await autopilotService.approve(...args);
      }
      toast({ title: 'Approved', description: attach ? 'Feedback attached to the existing post.' : 'Post created on the selected board.' });
      await loadSuggestions();
    } catch (err: any) {
      toast({
        title: 'Approve failed',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (suggestion: AutopilotSuggestion) => {
    if (!orgId) return;
    setActionId(suggestion.id);
    try {
      await autopilotService.reject(orgId, suggestion.id);
      toast({ title: 'Rejected', description: 'Suggestion marked as rejected.' });
      await loadSuggestions();
    } catch (err: any) {
      toast({
        title: 'Reject failed',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setActionId(null);
    }
  };

  const handleSubmitRaw = async () => {
    if (!orgId || !rawText.trim()) return;
    const email = rawEmail.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({ title: 'Email required', description: 'Please enter a valid user email.', variant: 'destructive' });
      return;
    }
    if (!rawBoardId) {
      toast({ title: 'Select a board', description: 'Choose which board to submit this feedback to.', variant: 'destructive' });
      return;
    }
    setSubmittingRaw(true);
    try {
      const metadata = { submitter_email: email };
      const res = await autopilotService.ingest(orgId, rawText, metadata, rawBoardId);
      if (res.data?.discarded) {
        toast({ title: 'Not feedback', description: res.data.reason || 'Text did not contain actionable feedback.', variant: 'destructive' });
      } else {
        toast({ title: 'Post created', description: 'Feedback has been posted to the selected board.' });
        setRawText('');
        setRawEmail('');
        setRawBoardId('');
        await loadSuggestions();
      }
    } catch (err: any) {
      toast({
        title: 'Submit failed',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setSubmittingRaw(false);
    }
  };

  if (orgLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!orgId) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">
        Select an organization to use Smartflow.
      </div>
    );
  }

  // Connection check unresolved — decide the view only after it resolves,
  // so users never flash the wrong screen.
  if (loadingIntegrations || meetLoading) {
    return <SmartflowSkeleton />;
  }

  if (integrationsError && !meetStatus?.available && !suggestions.some(s => s.meet_reference)) {
    return (
      <div className={`${WIDE_CONTAINER} h-full flex items-center justify-center py-6 bg-background`}>
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <p className="text-sm font-semibold">Couldn&rsquo;t load Smartflow</p>
          <p className="text-sm text-muted-foreground">{integrationsError}</p>
          <Button variant="outline" size="sm" onClick={checkIntegrations}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const meetControl = meetStatus && ['admin', 'owner'].includes(organizationRole || '') && (
    <GoogleMeetPilot key={orgId} orgId={orgId} status={meetStatus} connectionError={meetError}
      onChange={updateMeetStatus} />
  );
  const hasConnectedIntegrations = connectedProviders.size > 0 || Boolean(meetStatus?.account_email) ||
    suggestions.some(suggestion => suggestion.source_platform === 'google_meet');
  const starterLimitReached = currentPlan !== 'pro' && connectedProviders.size >= 1;

  if (!loadingIntegrations && !hasConnectedIntegrations) {
    return (
      <div className={`${WIDE_CONTAINER} h-full flex flex-col py-6 bg-background`}>
        <header className="shrink-0 mb-6">
          <h1 className="type-page-title font-switzer text-xl font-semibold tracking-tight">Get Started with Smartflow</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect your support tools and let Smartflow find feedback for you 🧠.
          </p>
        </header>
        <PaidFeatureGate featureName="Smartflow" feature="autopilot_manual">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
            {INTEGRATION_PROVIDERS.map((provider) => {
              const Icon = provider.icon;
              return (
                <SmartFlowSourceTile key={provider.key} name={provider.name}
                  icon={<Icon className="h-5 w-5" />} brandColor={INTEGRATION_BRAND_COLORS[provider.key]}
                  onConnect={() => provider.startConnect(orgId)} />
              );
            })}
            {meetControl}
          </div>
          <IntercomUnderReviewNotice className="mt-3 max-w-lg" />
        </PaidFeatureGate>
      </div>
    );
  }

  const empty = EMPTY_MESSAGES[statusFilter] || EMPTY_MESSAGES.all;

  return (
    <div className={`${WIDE_CONTAINER} h-full flex flex-col py-6 bg-background`}>
      {/* Header */}
      <header className="shrink-0 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="type-page-title font-switzer text-lg font-semibold tracking-tight">Smartflow</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Approve manually or enable automatic review.
            </p>
          </div>
          <Link href="/admin/organization?tab=integrations">
            <Button variant="outline" size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              Connect apps
            </Button>
          </Link>
        </div>
      </header>

      <PaidFeatureGate featureName="Smartflow" feature="autopilot_manual">
      {meetStatus?.account_email && <div className="mb-4">{meetControl}</div>}
      {!meetStatus?.account_email && meetError && <p role="alert" className="mb-4 text-xs text-destructive">{meetError}</p>}
      <div className="flex-1 min-h-0 grid grid-cols-[1.5fr_1fr] grid-rows-[minmax(0,1fr)] gap-6 items-start overflow-hidden">
        {/* Left: Queue (scrollable) */}
        <section className="min-h-0 max-h-full overflow-y-auto pr-1 pb-1">
          {/* Tabs */}
          <div className="sticky top-0 z-10 space-y-3 bg-background/95 pb-3 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="smartflow-source-filter" className="text-xs font-medium text-muted-foreground">Source</label>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger id="smartflow-source-filter" className="h-9 w-[180px] bg-card text-xs">
                  <SelectValue placeholder="All sources" />
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_FILTERS.map((source) => (
                    <SelectItem key={source.key} value={source.key}>{source.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
              {TAB_LIST.map((tab) => {
                const isActive = statusFilter === tab.key;
                const count = tab.key === 'all'
                  ? sourceSuggestions.length
                  : sourceSuggestions.filter((s) => s.status === tab.key).length;
                return (
                  <button
                    key={tab.key}
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`relative flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isActive
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-card/60 hover:text-foreground'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{count}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* List */}
          <div className="mt-1">
            {loadingList ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredSuggestions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
                <p className="text-sm font-semibold">{empty.bold}</p>
                <p className="mt-1 text-xs text-muted-foreground">{sourceFilter === 'all' ? empty.muted : 'No feedback from this source in this status. Try another source or status.'}</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {filteredSuggestions.map((s) => {
                  const busy = actionId === s.id;
                  const isPending = s.status === 'pending';
                  const dotColor = SOURCE_DOT[s.source_platform || s.source || ''] || 'bg-slate-400';
                  return (
                    <li key={s.id} className="group rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/30 sm:p-5">
                      <div className="flex flex-wrap items-start gap-x-3 gap-y-4">
                        {/* Dot */}
                        <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${dotColor}`} />

                        {/* Content */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {(s.source_platform || s.source) && (
                              <span className="inline-flex rounded-md bg-muted/60 px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                {s.meet_reference ? 'Google Meet' : s.source || s.source_platform}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 break-words text-sm font-semibold leading-snug">
                            {s.suggested_title || 'Untitled suggestion'}
                          </h3>
                          {s.suggested_body && (
                            <p className={`mt-1 break-words text-xs leading-relaxed text-muted-foreground ${s.meet_reference ? '' : 'line-clamp-1'}`}>
                              {s.suggested_body}
                            </p>
                          )}
                          {s.meet_reference && (
                            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                              {s.meet_reference.speaker && (
                                <GoogleMeetSpeakerReview key={s.id} orgId={orgId} suggestionId={s.id} status={s.status}
                                  speaker={s.meet_reference.speaker} trackedUsers={trackedUsers}
                                  approvalUser={meetApprovalUsers[s.id] || ''}
                                  onApproveAs={s.status === 'pending' ? id => setMeetApprovalUsers(previous =>
                                    ({ ...previous, [s.id]: id })) : undefined} />
                              )}
                              <blockquote className="break-words border-l-2 pl-2">“{s.source_text}”</blockquote>
                              <a className="font-medium text-primary hover:underline" href={s.meet_reference.url}
                                target="_blank" rel="noreferrer">
                                Meeting · {formatDate(s.meet_reference.started_at)}
                              </a>
                              {s.meet_reviewed_post_id && (
                                <Link className="ml-3 text-primary hover:underline"
                                  href={`/admin/feedback?post=${s.meet_reviewed_post_id}`}>View reviewed post</Link>
                              )}
                            </div>
                          )}
                          {s.possible_duplicate_post_id && (
                            <Link
                              href={`/admin/feedback?post=${s.possible_duplicate_post_id}`}
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              Possible duplicate
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}

                          {/* Source text expandable */}
                          {!s.meet_reference && <details className="mt-2 text-xs text-muted-foreground">
                            <summary className="cursor-pointer select-none hover:text-foreground transition-colors">
                              View source text
                            </summary>
                            <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 border p-3 font-mono text-[11px] leading-relaxed">
                              {s.source_text}
                            </pre>
                          </details>}

                          {/* Board select + actions (pending only) */}
                          {isPending && (
                            <div className="mt-3 flex flex-wrap items-center gap-2.5">
                              <Select
                                value={approveBoardById[s.id] || ''}
                                onValueChange={(v) =>
                                  setApproveBoardById((prev) => ({ ...prev, [s.id]: v }))
                                }
                                disabled={busy || boards.length === 0}
                              >
                                <SelectTrigger className="w-[200px] h-8 text-xs">
                                  <SelectValue
                                    placeholder={boards.length ? 'Select board…' : 'No boards'}
                                  />
                                </SelectTrigger>
                                <SelectContent>
                                  {boards.map((b) => (
                                    <SelectItem key={b.id} value={b.id}>
                                      {b.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {s.meet_reference && s.possible_duplicate_post_id && (
                                <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleApprove(s, true)}>
                                  Approve and attach
                                </Button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Timestamp + row actions */}
                        <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                          <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                            {formatDate(s.created_at)}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {isPending ? (
                              <>
                                <button
                                  onClick={() => handleReject(s)}
                                  disabled={busy}
                                  className="inline-flex min-h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                                >
                                  Dismiss
                                </button>
                                <button
                                  onClick={() => handleApprove(s)}
                                  disabled={busy || !approveBoardById[s.id]}
                                  className="inline-flex min-h-8 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                                >
                                  {busy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    s.meet_reference ? 'Approve and create post' : 'Approve'
                                  )}
                                </button>
                              </>
                            ) : s.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                <Check className="h-3 w-3" />
                                Approved
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                                <X className="h-3 w-3" />
                                Dismissed
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Right: Raw text submission */}
        <section className="flex min-h-0 max-h-full flex-col gap-4 overflow-y-auto rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Submit Feedback</h2>
            <p className="text-xs text-muted-foreground mt-1">Paste a conversation and enter the customer’s email to create feedback on their behalf.</p>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste your feedback text here..."
            className="flex min-h-[120px] w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
          />

          <div className="flex gap-2">
            <div className="flex flex-col gap-1.5 flex-1">
              <label htmlFor="manual-feedback-email" className="text-xs font-medium text-muted-foreground">Email</label>
              <input
                id="manual-feedback-email"
                type="email"
                required
                maxLength={254}
                value={rawEmail}
                onChange={(e) => setRawEmail(e.target.value)}
                placeholder="Enter the user’s email"
                className="flex h-9 w-full rounded-lg border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                list="tracked-users-list"
              />
              <datalist id="tracked-users-list">
                {trackedUsers.filter((u) => u.email).map((u) => (
                  <option key={u.id} value={u.email!}>{u.display_name || u.email}</option>
                ))}
              </datalist>
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <label className="text-xs font-medium text-muted-foreground">Board</label>
              <Select value={rawBoardId} onValueChange={setRawBoardId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select board…" />
                </SelectTrigger>
                <SelectContent>
                  {boards.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            A valid customer email is required to link this post to a user.
          </p>

          <Button
            size="sm"
            onClick={handleSubmitRaw}
            disabled={!rawText.trim() || !rawBoardId || submittingRaw}
            className="w-full"
          >
            {submittingRaw ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Submit
          </Button>
        </section>
      </div>
      </PaidFeatureGate>
    </div>
  );
}

export default function AutopilotPage() {
  return (
    <ProtectedRoute>
      <AutopilotPageInner />
    </ProtectedRoute>
  );
}
