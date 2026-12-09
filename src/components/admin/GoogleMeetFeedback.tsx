'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { googleMeetService, meetSpeakerLabel, type GoogleMeetFeedback as Feedback } from '@/services/googleMeetService';

export function GoogleMeetFeedback({ orgId, postId }: { orgId: string; postId?: string }) {
  const [feedback, setFeedback] = useState<Feedback[]>([]);

  useEffect(() => {
    let current = true;
    googleMeetService.feedback(orgId, postId)
      .then(items => { if (current) setFeedback(items); })
      .catch(() => {});
    return () => { current = false; };
  }, [orgId, postId]);

  if (!feedback.length) return null;
  return (
    <section className="mb-3 min-w-0 rounded-lg border bg-card p-3 text-xs" aria-label="Google Meet feedback">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{postId ? 'Google Meet feedback' : 'Google Meet requests to review'}</h3>
        {!postId && <Link href="/admin/autopilot" className="font-medium text-primary hover:underline">Review in Smart Flow</Link>}
      </div>
      <ul className="mt-2 divide-y">
        {feedback.map(item => (
          <li key={item.id} className="space-y-1 py-2">
            <p className="font-medium">{item.suggested_title}</p>
            {item.meet_reference.speaker && (
              <p>{item.meet_reference.speaker.google_user_id && `${item.meet_reference.speaker.display_name} · `}
                {meetSpeakerLabel(item.meet_reference.speaker)}</p>
            )}
            <blockquote className="break-words border-l-2 pl-2 text-muted-foreground">“{item.source_text}”</blockquote>
            <a href={item.meet_reference.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              Meeting · {new Date(item.meet_reference.started_at).toLocaleDateString()}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
