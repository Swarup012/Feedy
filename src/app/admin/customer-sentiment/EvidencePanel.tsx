import { useCallback, useEffect, useRef, useState } from 'react';
import { Content } from '@radix-ui/react-dialog';
import Link from 'next/link';
import { X } from 'lucide-react';
import { Sheet, SheetClose, SheetDescription, SheetOverlay, SheetPortal, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { sentimentService, type ActionEvidencePage, type ActionSource, type SentimentAction } from '@/services/sentimentService';

export const sourceLabel = (source: ActionSource) => source === 'slack' ? 'Slack' : 'Direct';
export const reportLabel = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'report' : 'reports'}`;
export const withoutEmails = (text: string) => text.replace(/[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:.]+/g, '[email removed]');
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const PAGE_SIZE = 3;

function EvidenceList({ action, fixture }: { action: SentimentAction; fixture: boolean }) {
  const [page, setPage] = useState<ActionEvidencePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (cursor: string | null) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const next = fixture && process.env.NODE_ENV !== 'production'
        ? (await import('./fixture')).sampleEvidence(action.id, cursor)
        : await sentimentService.actionEvidence(action.id, {
          limit: PAGE_SIZE, cursor: cursor ?? undefined, signal: controller.signal,
        });
      if (!controller.signal.aborted) setPage(previous => cursor !== null && previous
        ? { ...next, evidence: [...previous.evidence, ...next.evidence] }
        : next);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [action.id, fixture]);

  useEffect(() => {
    void load(null);
    return () => request.current?.abort();
  }, [load]);

  return <>
    <header className="shrink-0 border-b border-[#ececea] px-5 py-4 pr-14 dark:border-border">
      <SheetTitle className="break-words text-base">{withoutEmails(action.title)}</SheetTitle>
      <SheetDescription className="mt-1 text-xs">{reportLabel(page?.total ?? action.report_count)}</SheetDescription>
    </header>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
      {page && page.evidence.length > 0 && <ul aria-label="Supporting excerpts" className="divide-y divide-[#ececea] dark:divide-border">
        {page.evidence.map(excerpt => <li key={excerpt.id} className="space-y-2 py-3 first:pt-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">{sourceLabel(excerpt.source)}</span>
            <time dateTime={excerpt.original_at}>{dateFormat.format(new Date(excerpt.original_at))}</time>
            <span className="capitalize">{excerpt.sentiment}</span>
          </div>
          <blockquote className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{withoutEmails(excerpt.text)}</blockquote>
          {excerpt.post_id && !fixture && <Link prefetch={false} href={`/admin/feedback?post=${encodeURIComponent(excerpt.post_id)}`}
            className="inline-block text-xs font-medium text-[#5b5bd6] hover:underline dark:text-primary">Linked Faddy post →</Link>}
        </li>)}
      </ul>}
      {page && page.evidence.length === 0 && !page.nextCursor && !loading && !failed &&
        <p className="text-[13px] text-muted-foreground">No excerpts are available.</p>}
      {loading && <div role="status" aria-label="Loading evidence" className="space-y-3">
        <Skeleton className="h-4 w-24" /><Skeleton className="h-10 w-full" />
      </div>}
      {failed && <div role="alert" className="space-y-2 text-[13px] text-muted-foreground">
        <p>Couldn’t load evidence.</p>
        <button type="button" className="font-medium text-[#5b5bd6] hover:underline dark:text-primary"
          onClick={() => void load(page?.nextCursor ?? null)}>Retry</button>
      </div>}
      {page?.nextCursor && !failed && <button type="button" disabled={loading}
        className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
        onClick={() => void load(page.nextCursor)}>Load more</button>}
      {page && page.nextCursor === null && page.evidence.length < page.total &&
        <p className="text-xs text-muted-foreground">Some original messages are no longer available.</p>}
      <p className="border-t border-[#ececea] pt-4 text-xs text-muted-foreground dark:border-border">
        Excerpts follow the original feedback’s permissions.
      </p>
    </div>
  </>;
}

export function EvidencePanel({ action, fixture }: { action: SentimentAction; fixture: boolean }) {
  return <Sheet>
    <SheetTrigger asChild>
      <button type="button" className="font-medium text-[#5b5bd6] hover:underline dark:text-primary">Review evidence →</button>
    </SheetTrigger>
    <SheetPortal>
      <SheetOverlay className="z-[var(--z-modal,400)] bg-black/[0.18]" />
      <Content aria-modal="true" className="fixed inset-y-0 right-0 z-[var(--z-modal,400)] flex h-dvh w-full max-w-[420px] flex-col border-l bg-background text-foreground shadow-lg">
        <SheetClose aria-label="Close evidence" className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <X aria-hidden="true" className="h-4 w-4" />
        </SheetClose>
        <EvidenceList action={action} fixture={fixture} />
      </Content>
    </SheetPortal>
  </Sheet>;
}
