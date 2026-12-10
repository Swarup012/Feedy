'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { AutopilotSuggestionStatus } from '@/services/autopilotService';
import { googleMeetService, type MeetSpeaker, type MeetTrackedUser } from '@/services/googleMeetService';

type Mapping = Awaited<ReturnType<typeof googleMeetService.getSpeakerMapping>>;
const nameOf = (user: MeetTrackedUser) => user.display_name || user.email || user.id;

export function GoogleMeetSpeakerReview({ orgId, suggestionId, status, speaker, trackedUsers, approvalUser, onApproveAs }: {
  orgId: string;
  suggestionId: string;
  status: AutopilotSuggestionStatus;
  speaker: MeetSpeaker;
  trackedUsers: MeetTrackedUser[];
  approvalUser: string;
  onApproveAs?: (id: string) => void;
}) {
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [selected, setSelected] = useState('');
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<MeetTrackedUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!speaker.google_user_id) return;
    let active = true;
    googleMeetService.getSpeakerMapping(orgId, suggestionId)
      .then(data => { if (active) setMapping(data); })
      .catch(() => { if (active) setError('Could not load speaker mapping.'); });
    return () => { active = false; };
  }, [orgId, suggestionId, speaker.google_user_id]);

  if (!speaker.google_user_id) return <p>Unknown speaker · Manual review</p>;

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (err) {
      const response = err as { response?: { data?: { message?: string } } };
      setError(response.response?.data?.message || 'Could not update speaker information.');
    } finally {
      setBusy(false);
    }
  }

  function change(operation: () => Promise<void>) {
    void run(async () => {
      await operation();
      setMapping(await googleMeetService.getSpeakerMapping(orgId, suggestionId));
      onApproveAs?.('');
    });
  }

  const options = found && !trackedUsers.some(user => user.id === found.id) ? [...trackedUsers, found] : trackedUsers;
  const override = options.find(user => user.id === approvalUser);
  const classification = mapping?.classification;
  const isPending = status === 'pending';
  const label = classification === 'internal' ? 'Teammate'
    : classification === 'customer' ? 'Verified by saved mapping' : 'Unverified customer';
  return (
    <div className="space-y-2">
      <p>{speaker.display_name}{status !== 'approved' && ` · ${label}`}</p>
      {mapping?.tracked_user && <p>Tracked user · {nameOf(mapping.tracked_user)}</p>}
      {mapping?.mapping && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() =>
          change(() => googleMeetService.unlinkSpeaker(orgId, suggestionId))}>Unlink</Button>
      )}
      {isPending && mapping && classification !== 'internal' && (!mapping.mapping || onApproveAs) && (
        <div className="flex flex-wrap items-center gap-2">
          <label>Tracked user{' '}
            <select value={selected} onChange={e => setSelected(e.target.value)} disabled={busy}
              className="max-w-56 rounded-md border bg-background px-2 py-1">
              <option value="">Select a tracked user</option>
              {options.map(user => <option key={user.id} value={user.id}>{nameOf(user)}</option>)}
            </select>
          </label>
          <label>Find by email{' '}
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy}
              className="max-w-56 rounded-md border bg-background px-2 py-1" />
          </label>
          <Button size="sm" variant="outline" disabled={busy || !email.trim()} onClick={() => void run(async () => {
            const user = await googleMeetService.findTrackedUser(orgId, email.trim());
            setFound(user);
            setSelected(user?.id || '');
            if (!user) setError('No tracked user matches that email.');
          })}>Find</Button>
          {!mapping.mapping && (
            <>
              <Button size="sm" variant="outline" disabled={busy || !selected} onClick={() =>
                change(() => googleMeetService.setSpeakerMapping(orgId, suggestionId, 'customer', selected))}>Confirm customer</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() =>
                change(() => googleMeetService.setSpeakerMapping(orgId, suggestionId, 'internal'))}>Mark as teammate</Button>
            </>
          )}
          {onApproveAs && <Button size="sm" variant="outline" disabled={busy || !selected}
            onClick={() => onApproveAs(selected)}>Use for this approval</Button>}
        </div>
      )}
      {isPending && approvalUser && onApproveAs && (
        <p>Approving as {override ? nameOf(override) : approvalUser}{' '}
          <button type="button" className="underline" onClick={() => onApproveAs('')}>Reset</button>
        </p>
      )}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  );
}
