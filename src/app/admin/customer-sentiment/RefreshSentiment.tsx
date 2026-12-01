import { useEffect, useState } from 'react';
import { sentimentService, type RefreshStatus } from '@/services/sentimentService';

const pending = (status: RefreshStatus | null) => status?.state === 'queued' || status?.state === 'running';
const pollMs = 4000;

export function RefreshSentiment({ onComplete }: { onComplete: () => void }) {
  const [status, setStatus] = useState<RefreshStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const busy = pending(status);
  const secondsLeft = status?.secondsLeft ?? 0;
  const cooling = secondsLeft > 0;

  useEffect(() => {
    if (submitting || (status && !busy && !cooling)) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const next = await sentimentService.refreshStatus();
        if (!active) return;
        setError('');
        setStatus(next);
        if (busy && !pending(next) && next.state !== 'failed') onComplete();
      } catch {
        if (!active) return;
        setError('Couldn’t check refresh status.');
        if (busy || cooling) timer = setTimeout(check, pollMs);
      }
    }
    if (status) timer = setTimeout(check, pollMs);
    else void check();
    return () => { active = false; clearTimeout(timer); };
  }, [status, submitting, busy, cooling, onComplete]);

  async function refresh() {
    setSubmitting(true);
    setError('');
    try {
      setStatus(await sentimentService.refresh());
    } catch {
      setError('Couldn’t start refresh. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const disabled = submitting || busy || cooling || (!status && !error);
  return <div className="space-y-1">
    <button type="button" disabled={disabled} onClick={refresh}
      className="rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted disabled:opacity-60">
      {submitting || busy ? 'Refreshing…' : cooling ? `Available again in ${Math.ceil(secondsLeft / 60)} min` : 'Refresh'}
    </button>
    {status && <p className="text-xs text-muted-foreground">
      Last updated {status.lastRunAt ? <time dateTime={status.lastRunAt}>{new Date(status.lastRunAt).toLocaleString()}</time> : '—'}
    </p>}
    {(error || status?.state === 'failed') && <p role="alert" className="text-xs text-destructive">
      {error || 'Sentiment refresh failed.'}
    </p>}
  </div>;
}
