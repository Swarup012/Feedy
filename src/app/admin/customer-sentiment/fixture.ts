import type { ActionEvidencePage, Overview, SentimentAction, Status, Topic, Week } from '@/services/sentimentService';

export const status: Status = { enabled: true, has_data: true, backfilled_through: null, last_report_at: null };

const weekly: Week[] = [
  [49, 24, 5, 7], [50, 25, 6, 7], [48, 25, 5, 6], [51, 28, 5, 7],
  [50, 27, 6, 7], [54, 31, 6, 7], [55, 34, 6, 6], [55, 33, 6, 7],
].map(([volume, positive, mixed, negative], i) => ({
  week_start: new Date(Date.UTC(2026, 9, 12 + i * 7)).toISOString().slice(0, 10),
  positive, neutral: volume - positive - mixed - negative, mixed, negative, volume, partial: i === 7,
}));

export const overview: Overview = {
  range: { from: '2026-10-12', to: '2026-12-01', weeks: 8, partial_current_week: true },
  totals: weekly.reduce((total, week) => ({
    positive: total.positive + week.positive,
    neutral: total.neutral + week.neutral,
    mixed: total.mixed + week.mixed,
    negative: total.negative + week.negative,
    reports_analyzed: total.reports_analyzed + week.volume,
  }), { positive: 0, neutral: 0, mixed: 0, negative: 0, reports_analyzed: 0 }),
  percentages: { positive: 55, neutral: 21, mixed: 11, negative: 13 },
  previous: { positive: 198, neutral: 100, mixed: 50, negative: 64, reports_analyzed: 412 },
  weekly,
};

export const topics: { topics: Topic[] } = {
  topics: [
    { topic: 'feedback', reports: 70, positive: 46, neutral: 20, mixed: 4, negative: 0, previous_reports: 105, previous_negative: 7 },
    { topic: 'roadmap', reports: 76, positive: 49, neutral: 19, mixed: 8, negative: 0, previous_reports: 96, previous_negative: 0 },
    { topic: 'widgets', reports: 70, positive: 46, neutral: 10, mixed: 13, negative: 1, previous_reports: 85, previous_negative: 7 },
    { topic: 'integrations', reports: 74, positive: 16, neutral: 12, mixed: 8, negative: 38, previous_reports: 75, previous_negative: 32 },
    { topic: 'billing', reports: 48, positive: 20, neutral: 9, mixed: 4, negative: 15, previous_reports: 51, previous_negative: 18 },
    { topic: 'onboarding', reports: 12, positive: 8, neutral: 3, mixed: 1, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'analytics', reports: 10, positive: 7, neutral: 2, mixed: 1, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'support_docs', reports: 8, positive: 5, neutral: 3, mixed: 0, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'changelog', reports: 14, positive: 10, neutral: 3, mixed: 1, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'api_webhooks', reports: 10, positive: 6, neutral: 3, mixed: 1, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'automation', reports: 19, positive: 13, neutral: 2, mixed: 4, negative: 0, previous_reports: 0, previous_negative: 0 },
    { topic: 'reliability', reports: 1, positive: 1, neutral: 0, mixed: 0, negative: 0, previous_reports: 0, previous_negative: 0 },
  ],
};

export function sampleTopics(count: string | null): Topic[] {
  if (count === '0') return [];
  if (count === '1') return topics.topics.filter(topic => topic.topic === 'reliability');
  return topics.topics;
}

const actionDefaults = { week_start: '2026-11-30', status: 'active', model: 'fixture', generated_at: '2026-12-01T00:00:00Z' } as const;
export const suggestedActions: { actions: SentimentAction[] } = { actions: [
  { ...actionDefaults, id: 'sample-slack', rank: 1, topic: 'integrations',
    title: 'Show how to fix Slack connection errors',
    reason: 'Customers repeatedly got stuck because they couldn’t tell which permission was missing.',
    report_count: 23, sources: ['slack', 'direct'] },
  { ...actionDefaults, id: 'sample-billing', rank: 2, topic: 'billing',
    title: 'Explain what each plan includes before billing',
    reason: 'Customers were surprised by what was covered after upgrading.',
    report_count: 14, sources: ['direct'] },
  { ...actionDefaults, id: 'sample-summary', rank: 3, topic: 'automation',
    title: 'Let admins edit a Smart Flow summary before it posts',
    reason: 'Customers want to correct the wording before the summary is posted.',
    report_count: 11, sources: ['slack'] },
] };

const evidencePages: Record<string, ActionEvidencePage[]> = {
  'sample-slack': [
    { total: 23, nextCursor: 'sample-slack-page-2', evidence: [
      { id: 'slack-1', text: 'The connection failed and I had no idea which permission I was supposed to add.',
        source: 'slack', original_at: '2026-11-21T12:00:00Z', sentiment: 'negative', post_id: null },
      { id: 'slack-2', text: 'Setup was fine until the error. A message saying what is missing would have saved me an hour.',
        source: 'direct', original_at: '2026-11-18T12:00:00Z', sentiment: 'negative', post_id: null },
      { id: 'slack-3', text: 'I got it working eventually, but guessing the scopes was annoying.',
        source: 'slack', original_at: '2026-11-12T12:00:00Z', sentiment: 'negative', post_id: null },
    ] },
    { total: 23, nextCursor: null, evidence: [
      { id: 'slack-4', text: 'It would help to show where to grant the requested permission.',
        source: 'direct', original_at: '2026-11-10T12:00:00Z', sentiment: 'negative', post_id: null },
    ] },
  ],
  'sample-billing': [{ total: 14, nextCursor: null, evidence: [
    { id: 'billing-1', text: 'I upgraded before I understood which limits applied to this plan.',
      source: 'direct', original_at: '2026-11-23T12:00:00Z', sentiment: 'negative', post_id: null },
  ] }],
  'sample-summary': [{ total: 11, nextCursor: null, evidence: [
    { id: 'summary-1', text: 'I spotted a misleading phrase in the summary but couldn’t edit it before it posted.',
      source: 'slack', original_at: '2026-11-24T12:00:00Z', sentiment: 'negative', post_id: null },
  ] }],
};

export function sampleEvidence(actionId: string, cursor: string | null): ActionEvidencePage {
  const pages = evidencePages[actionId];
  const page = cursor === null ? pages?.[0] : pages?.find((_, index) => index > 0 && pages[index - 1].nextCursor === cursor);
  if (!page) throw new Error('Sample evidence page unavailable.');
  return page;
}
