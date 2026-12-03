import { useId, useState } from 'react';
import type { Overview, Sentiment, Topic } from '@/services/sentimentService';
import { topicLabel } from './topics';

export const kinds: Sentiment[] = ['positive', 'neutral', 'mixed', 'negative'];
export const colors: Record<Sentiment, string> = {
  positive: '#12b76a', neutral: '#c9c9c4', mixed: '#f79009', negative: '#f04438',
};
const secondary = 'text-[#6b6b66] dark:text-muted-foreground';
const rowBorder = 'border-b border-[#ececea] dark:border-border';
const share = (count: number, total: number) => total ? count / total * 100 : 0;
const points = (current: number, total: number, previous: number, previousTotal: number) =>
  Math.round(share(current, total) - share(previous, previousTotal));

function Bar({ counts, total, percentages, height }: {
  counts: Record<Sentiment, number>;
  total: number;
  percentages?: Record<Sentiment, number>;
  height: 6 | 10;
}) {
  const label = kinds.map(kind =>
    `${kind} ${percentages?.[kind] ?? Math.round(share(counts[kind], total))}%`).join(', ');
  return <div role="img" aria-label={label} className="flex w-full overflow-hidden bg-[#ececea] dark:bg-muted"
    style={{ height, borderRadius: height / 2, gap: height === 10 ? 2 : 0 }}>
    {kinds.filter(kind => counts[kind] > 0).map(kind =>
      <span key={kind} style={{ flex: counts[kind], backgroundColor: colors[kind] }} />)}
  </div>;
}

function PointChange({ value, goodWhenUp, equal = '–' }: {
  value: number; goodWhenUp: boolean; equal?: string;
}) {
  if (value === 0) return <span className={secondary}>{equal}</span>;
  const good = (value > 0) === goodWhenUp;
  return <span className={good ? 'text-[#079455]' : 'text-[#d92d20]'}>
    {value > 0 ? '▲' : '▼'} {Math.abs(value)} pts
  </span>;
}

export function SentimentOverview({ overview, topics }: { overview: Overview; topics: Topic[] }) {
  const { totals, percentages, previous, range } = overview;
  const delta = points(totals.positive, totals.reports_analyzed, previous.positive, previous.reports_analyzed);
  const frustration = topics.filter(topic => topic.reports >= 5 && share(topic.negative, topic.reports) >= 20)
    .sort((a, b) => b.negative - a.negative || a.topic.localeCompare(b.topic)).slice(0, 2);
  return <section aria-label="Sentiment overview" className="flex flex-col gap-3.5">
    <div className="flex flex-wrap items-baseline gap-3">
      <span className="text-[40px] font-semibold leading-none tracking-[-0.02em]">{percentages.positive}%</span>
      <span className="text-[15px] font-medium">of feedback is positive</span>
      {previous.reports_analyzed >= 10 && <span className="text-[13px]">
        <PointChange value={delta} goodWhenUp equal="No change" />
        {delta !== 0 && <span className={delta > 0 ? 'text-[#079455]' : 'text-[#d92d20]'}> vs previous {range.weeks} weeks</span>}
      </span>}
      <span className={`ml-auto text-xs ${secondary}`}>
        {totals.reports_analyzed.toLocaleString()} feedback reports analyzed
      </span>
    </div>
    <Bar counts={totals} total={totals.reports_analyzed} percentages={percentages} height={10} />
    <ul aria-label="Sentiment breakdown" className="flex flex-wrap gap-5 text-xs text-[#4b4b47] dark:text-muted-foreground">
      {kinds.map(kind => <li key={kind} className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[kind] }} />
        <span className="capitalize">{kind} {percentages[kind]}%</span>
      </li>)}
    </ul>
    {frustration.length > 0 && <p className="text-[13px] text-[#4b4b47] dark:text-muted-foreground">
      Frustration is concentrated in <b className="font-semibold text-[#1f1f1e] dark:text-foreground">{topicLabel(frustration[0].topic)}</b>
      {frustration.length > 1 && <> and <b className="font-semibold text-[#1f1f1e] dark:text-foreground">{topicLabel(frustration[1].topic)}</b></>}.
    </p>}
  </section>;
}

const TOPIC_LIMIT = 6;

export function SentimentTopics({ topics, weeks }: { topics: Topic[]; weeks: number }) {
  const [expanded, setExpanded] = useState(false);
  const tableId = useId();
  const ordered = [...topics].sort((a, b) => b.reports - a.reports ||
    share(b.negative, b.reports) - share(a.negative, a.reports)).map(topic => ({
    topic,
    delta: topic.reports >= 5 && topic.previous_reports >= 5
      ? points(topic.negative, topic.reports, topic.previous_negative, topic.previous_reports)
      : 0,
  }));
  const visible = expanded ? ordered : ordered.slice(0, TOPIC_LIMIT);
  const showChange = ordered.some(({ delta }) => delta !== 0);

  return <section className="min-w-0">
    <h2 className="text-[15px] font-semibold">What’s driving sentiment</h2>
    <p className={`mb-3 mt-0.5 text-xs ${secondary}`}>
      Topics by report volume.{showChange && ` Change is the negative share versus the previous ${weeks} weeks.`}
    </p>
    {visible.length ? <table id={tableId} className="w-full table-fixed text-left text-[13px]">
      <colgroup>
        <col />
        <col className="w-[62px] sm:w-[90px]" />
        <col className="w-[56px] sm:w-[140px] lg:w-[240px]" />
        <col className="w-[55px] sm:w-16" />
        {showChange && <col className="w-[55px] sm:w-16" />}
      </colgroup>
      <thead className={`text-xs ${rowBorder} ${secondary}`}>
        <tr>
          <th scope="col" className="pb-2 font-normal">Topic</th>
          <th scope="col" className="pb-2 font-normal">Reports</th>
          <th scope="col" className="break-words pb-2 font-normal">Sentiment</th>
          <th scope="col" className="pb-2 text-right font-normal">Negative</th>
          {showChange && <th scope="col" className="pb-2 text-right font-normal">Change</th>}
        </tr>
      </thead>
      <tbody>{visible.map(({ topic, delta }) => <tr key={topic.topic} className={rowBorder}>
        <th scope="row" className="break-words py-3 pr-2 font-medium sm:pr-4">{topicLabel(topic.topic)}</th>
        <td className={`break-words pr-1 ${secondary}`}>
          {topic.reports.toLocaleString()} {topic.reports === 1 ? 'report' : 'reports'}
        </td>
        <td className="pr-1 sm:pr-4"><Bar counts={topic} total={topic.reports} height={6} /></td>
        <td className="text-right">{topic.reports ? `${Math.round(share(topic.negative, topic.reports))}%` : '–'}</td>
        {showChange && <td className="text-right"><PointChange value={delta} goodWhenUp={false} /></td>}
      </tr>)}</tbody>
    </table> : <p className={`text-[13px] ${secondary}`}>No topics for this period.</p>}
    {ordered.length > TOPIC_LIMIT && <button type="button" aria-expanded={expanded} aria-controls={tableId}
      className="mt-3 text-[13px] font-medium text-[#5b5bd6] hover:underline dark:text-primary"
      onClick={() => setExpanded(value => !value)}>
      {expanded ? 'Show fewer' : `Show all ${ordered.length} topics`}
    </button>}
  </section>;
}
