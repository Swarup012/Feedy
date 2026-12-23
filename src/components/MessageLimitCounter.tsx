'use client';

import { useEffect, useState } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import api from '@/lib/api';

interface UsageData {
  used: number;
  limit: number;
  remaining: number;
}

interface MessageLimitCounterProps {
  orgId: string;
  /** Trigger a re-fetch when this value changes (e.g. after sending a message) */
  refreshKey?: number;
  className?: string;
}

export function MessageLimitCounter({ orgId, refreshKey, className }: MessageLimitCounterProps) {
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchUsage() {
      try {
        setLoading(true);
        setUsage(null);
        const res = await api.get(`/api/organizations/${orgId}/feedback-chat/usage`);
        if (!cancelled && res.data?.success) setUsage(res.data.data);
      } catch (err) {
        console.error('Failed to fetch AI chat usage:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchUsage();
    return () => { cancelled = true; };
  }, [orgId, refreshKey]);

  if (!loading && (!usage || usage.limit < 0)) return null;

  const percent = usage && usage.limit > 0
    ? Math.min(100, Math.round((usage.used / usage.limit) * 100))
    : 0;
  const isAtLimit = !!usage && usage.remaining === 0;
  const isNearLimit = percent >= 80 && !isAtLimit;
  const label = loading ? 'Loading AI chat usage' : usage
    ? `${usage.used} of ${usage.limit} AI chat messages used this month; ${usage.remaining} remaining`
    : 'AI chat usage unavailable';

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn('relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
          >
            <svg viewBox="0 0 36 36" className="h-7 w-7 -rotate-90" aria-hidden="true">
              <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" className="opacity-20" />
              <circle
                cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3"
                pathLength="100" strokeDasharray={`${percent} 100`} strokeLinecap="round"
                className={cn(isAtLimit ? 'text-destructive' : isNearLimit ? 'text-amber-500' : 'text-primary', loading && 'animate-pulse')}
              />
            </svg>
            <span className="absolute text-[10px] font-semibold tabular-nums" aria-hidden="true">
              {loading ? '…' : `${percent}%`}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
