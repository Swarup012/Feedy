import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { sentimentService, type SentimentAction } from '@/services/sentimentService';
import { EvidencePanel, reportLabel, sourceLabel, withoutEmails } from './EvidencePanel';

export function FixNext({ fixture }: { fixture: boolean }) {
  const [actions, setActions] = useState<SentimentAction[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = fixture && process.env.NODE_ENV !== 'production'
          ? (await import('./fixture')).suggestedActions
          : await sentimentService.actions(controller.signal);
        if (!controller.signal.aborted) setActions(result.actions.slice(0, 3));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [fixture, attempt]);

  return <section aria-label="Fix next" className="min-w-0">
    <h2 className="text-[15px] font-semibold">Fix next</h2>
    <p className="mt-0.5 text-xs text-[#6b6b66] dark:text-muted-foreground">
      Generated weekly from recurring issues. Review the evidence before acting.
    </p>
    {failed ? <div role="alert" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
      <span>Couldn’t load suggested actions.</span>
      <button type="button" className="font-medium text-[#5b5bd6] hover:underline dark:text-primary"
        onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Retry</button>
    </div> : actions === null ? <div role="status" aria-label="Loading suggested actions" className="space-y-4 py-4">
      {[0, 1, 2].map(index => <Skeleton key={index} className="h-11 w-full" />)}
    </div> : actions.length === 0 ? <p className="py-4 text-[13px] text-muted-foreground">
      No suggested actions yet. They appear once enough recurring feedback comes in.
    </p> : <ol>
      {actions.map(action => <li key={action.id} className="flex gap-3 border-b border-[#ececea] py-3.5 dark:border-border">
        <span aria-hidden="true" className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#f1f1ef] text-[11px] font-semibold text-[#6b6b66] dark:bg-muted dark:text-muted-foreground">
          {action.rank}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">{withoutEmails(action.title)}</h3>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{withoutEmails(action.reason)}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <span className="text-muted-foreground">
              {reportLabel(action.report_count)}{action.sources.length > 0 && ` · ${action.sources.map(sourceLabel).join(', ')}`}
            </span>
            <EvidencePanel action={action} fixture={fixture} />
          </div>
        </div>
      </li>)}
    </ol>}
  </section>;
}
