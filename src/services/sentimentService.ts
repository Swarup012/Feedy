import api from '@/lib/api';

export type Sentiment = 'positive' | 'neutral' | 'mixed' | 'negative';
export type Counts = Record<Sentiment, number> & { reports_analyzed: number };
export type Filters = { range: '4w' | '8w'; source: 'all' | 'direct' | 'slack' };
export type Status = { enabled: boolean; backfilled_through: string | null; has_data: boolean; last_report_at: string | null };
export type Week = Record<Sentiment, number> & { week_start: string; volume: number; partial: boolean };
export type Overview = { range: { from: string; to: string; weeks: number; partial_current_week: boolean }; totals: Counts; percentages: Record<Sentiment, number>; previous: Counts; weekly: Week[] };
export type Topic = Record<Sentiment, number> & { topic: string; reports: number; previous_reports: number; previous_negative: number };
export type ActionSource = 'direct' | 'slack';
export type SentimentAction = {
  id: string; week_start: string; rank: number; title: string; reason: string; topic: string;
  report_count: number; sources: ActionSource[]; status: 'active' | 'archived'; model: string; generated_at: string;
};
export type ActionEvidence = {
  id: string; text: string; source: ActionSource; original_at: string;
  sentiment: Exclude<Sentiment, 'mixed'>; post_id: string | null;
};
export type ActionEvidencePage = { total: number; evidence: ActionEvidence[]; nextCursor: string | null };

export const sentimentService = {
  async actions(signal?: AbortSignal) {
    return (await api.get<{ data: { actions: SentimentAction[] } }>('/api/sentiment/actions', { signal })).data.data;
  },
  async actionEvidence(id: string, { limit, cursor, signal }: {
    limit?: number; cursor?: string; signal?: AbortSignal;
  } = {}) {
    return (await api.get<{ data: ActionEvidencePage }>(`/api/sentiment/actions/${encodeURIComponent(id)}/evidence`, {
      params: { limit, cursor }, signal,
    })).data.data;
  },
  async refresh() { return (await api.post<{ data: RefreshStatus }>('/api/sentiment/refresh')).data.data; },
  async refreshStatus() { return (await api.get<{ data: RefreshStatus }>('/api/sentiment/refresh-status')).data.data; },
  async status() { return (await api.get<{ data: Status }>('/api/sentiment/status')).data.data; },
  async overview(params: Filters) { return (await api.get<{ data: Overview }>('/api/sentiment/overview', { params })).data.data; },
  async topics(params: Filters) { return (await api.get<{ data: { topics: Topic[] } }>('/api/sentiment/topics', { params })).data.data; },
};

export type RefreshStatus = {
  state: 'idle' | 'queued' | 'running' | 'cooldown' | 'failed';
  lastRunAt: string | null;
  secondsLeft: number;
  message?: string;
};
