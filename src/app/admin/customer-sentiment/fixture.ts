import type { Overview, Status, Topic, Week } from '@/services/sentimentService';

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
    { topic: 'feedback', reports: 100, positive: 66, neutral: 28, mixed: 6, negative: 0, previous_reports: 105, previous_negative: 7 },
    { topic: 'roadmap', reports: 100, positive: 65, neutral: 25, mixed: 10, negative: 0, previous_reports: 96, previous_negative: 0 },
    { topic: 'widgets', reports: 90, positive: 60, neutral: 12, mixed: 17, negative: 1, previous_reports: 85, previous_negative: 7 },
    { topic: 'integrations', reports: 74, positive: 16, neutral: 12, mixed: 8, negative: 38, previous_reports: 75, previous_negative: 32 },
    { topic: 'billing', reports: 48, positive: 20, neutral: 9, mixed: 4, negative: 15, previous_reports: 51, previous_negative: 18 },
  ],
};
