import type { Week } from '@/services/sentimentService';
import { colors, kinds } from './SentimentSummary';
import { weekLabel } from './topics';

const series = ['positive', 'negative'] as const;
const left = 48;
const right = 754;
const top = 16;
const bottom = 158;

export function SentimentTrend({ weeks }: { weeks: Week[] }) {
  const maxVolume = Math.max(1, ...weeks.map(week => week.volume));
  const highest = Math.max(0, ...weeks.flatMap(week =>
    week.volume ? series.map(kind => week[kind] / week.volume * 100) : []));
  const axisMax = Math.max(50, (Math.floor(highest / 25) + 1) * 25);
  const ticks = Array.from({ length: axisMax / 25 + 1 }, (_, index) => index * 25);
  const step = (right - left) / Math.max(1, weeks.length - 1);
  const x = (index: number) => left + index * step;
  const y = (percentage: number) => bottom - (bottom - top) * percentage / axisMax;

  return <section>
    <h2 className="text-[15px] font-semibold">Trend</h2>
    <p className="mb-3 mt-0.5 text-xs text-[#6b6b66] dark:text-muted-foreground">
      Positive and negative share of reports per week. Grey bars show weekly volume.
    </p>
    <div className="mb-2 flex gap-4 text-xs text-[#4b4b47] dark:text-muted-foreground">
      {series.map(kind => <span key={kind} className="inline-flex items-center gap-1.5 capitalize">
        <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[kind] }} />{kind}
      </span>)}
    </div>
    <div className="overflow-x-auto">
      <svg viewBox="0 0 820 192" className="block w-full min-w-[460px]" aria-hidden="true">
        {ticks.map(tick => <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="stroke-[#ececea] dark:stroke-border" />
          <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-[#6b6b66] text-[11px] dark:fill-muted-foreground">{tick}%</text>
        </g>)}
        {weeks.map((week, index) => {
          const barHeight = week.volume / maxVolume * 35;
          return <g key={week.week_start}>
            {barHeight > 0 && <rect x={x(index) - 10} y={bottom - barHeight} width={20} height={barHeight} rx={2} fill="#ececea" />}
            <text x={x(index)} y={bottom + 21} textAnchor="middle" className="fill-[#6b6b66] text-[11px] dark:fill-muted-foreground">
              {weekLabel(week.week_start)}{week.partial ? ' *' : ''}
            </text>
          </g>;
        })}
        {series.map(kind => {
          const values = weeks.map(week => week.volume ? week[kind] / week.volume * 100 : null);
          const last = values.findLastIndex(value => value !== null);
          return <g key={kind}>
            {values.map((value, index) => {
              const previous = values[index - 1];
              if (value === null || previous == null) return null;
              return <line key={weeks[index].week_start} data-series={kind} data-to-week={weeks[index].week_start}
                x1={x(index - 1)} x2={x(index)} y1={y(previous)} y2={y(value)}
                stroke={colors[kind]} strokeWidth={2} vectorEffect="non-scaling-stroke"
                strokeDasharray={weeks[index].partial ? '5 4' : undefined} />;
            })}
            {values.map((value, index) => value !== null && (index === last ||
              (values[index - 1] == null && values[index + 1] == null))
              ? <circle key={weeks[index].week_start} cx={x(index)} cy={y(value)} r={3} fill={colors[kind]} />
              : null)}
            {last >= 0 && <text x={x(last) + 8} y={y(values[last]!) + (kind === 'positive' ? -4 : 9)}
              fill={colors[kind]} fontSize={11} fontWeight={600}>{Math.round(values[last]!)}%</text>}
          </g>;
        })}
      </svg>
    </div>
    {weeks.some(week => week.partial) && <p className="text-xs text-[#6b6b66] dark:text-muted-foreground">* Week in progress</p>}
    <table className="sr-only">
      <caption>Weekly sentiment reports</caption>
      <thead><tr><th>Week</th><th>Positive</th><th>Neutral</th><th>Mixed</th><th>Negative</th><th>Volume</th></tr></thead>
      <tbody>{weeks.map(week => <tr key={week.week_start}>
        <th scope="row">{weekLabel(week.week_start)} {week.partial && 'Week in progress'}</th>
        {kinds.map(kind => <td key={kind}>{week[kind]}</td>)}<td>{week.volume}</td>
      </tr>)}</tbody>
    </table>
  </section>;
}
