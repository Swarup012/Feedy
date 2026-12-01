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

export function SentimentTopics({ topics, weeks }: { topics: Topic[]; weeks: number }) {
  return <section>
    <h2 className="text-[15px] font-semibold">What’s driving sentiment</h2>
    <p className={`mb-3 mt-0.5 text-xs ${secondary}`}>
      Topics by report volume. Change is the negative share versus the previous {weeks} weeks.
    </p>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] table-fixed text-left text-[13px]">
        <thead className={`text-xs ${rowBorder} ${secondary}`}>
          <tr>
            <th className="pb-2 font-normal">Topic</th>
            <th className="w-20 pb-2 font-normal">Reports</th>
            <th className="w-[clamp(120px,31%,240px)] pb-2 pr-4 font-normal">Sentiment</th>
            <th className="w-[70px] pb-2 font-normal">Negative</th>
            <th className="w-[70px] pb-2 font-normal">Change</th>
          </tr>
        </thead>
        <tbody>{topics.map(topic => {
          const comparable = topic.reports >= 5 && topic.previous_reports >= 5;
          const delta = comparable
            ? points(topic.negative, topic.reports, topic.previous_negative, topic.previous_reports)
            : 0;
          return <tr key={topic.topic} className={rowBorder}>
            <th scope="row" className="py-3 pr-4 font-medium">{topicLabel(topic.topic)}</th>
            <td className={secondary}>{topic.reports.toLocaleString()} reports</td>
            <td className="pr-4"><Bar counts={topic} total={topic.reports} height={6} /></td>
            <td>{topic.reports ? `${Math.round(share(topic.negative, topic.reports))}%` : '–'}</td>
            <td><PointChange value={delta} goodWhenUp={false} /></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
