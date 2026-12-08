'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { googleMeetService, type GoogleMeetStatus, type GoogleMeetSurface } from '@/services/googleMeetService';

const proofKey = (orgId: string) => `google-meet-oauth:${orgId}`;
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function finishGoogleMeetConnection(orgId: string) {
  const payload = new URLSearchParams(window.location.hash.slice(1));
  const state = payload.get('meet_state');
  if (!state) return null;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  const proof = sessionStorage.getItem(proofKey(orgId));
  sessionStorage.removeItem(proofKey(orgId));
  const code = payload.get('meet_code');
  if (!proof || !code) throw new Error('Google Meet connection was cancelled or expired. Start again to reconnect.');
  return googleMeetService.complete(orgId, code, state, proof);
}

function message(error: unknown) {
  const response = error as { response?: { data?: { message?: string } } };
  return response.response?.data?.message || (error instanceof Error ? error.message : 'Google Meet request failed.');
}

export function useGoogleMeetConnection(orgId?: string) {
  const [record, setRecord] = useState<{ orgId: string; status: GoogleMeetStatus } | null>(null);
  const [connectionError, setConnectionError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    const id = orgId;
    let active = true;
    setConnectionError('');
    setLoading(true);
    async function load() {
      try {
        const status = await googleMeetService.getStatus(id);
        if (!active) return;
        setRecord({ orgId: id, status });
        const connected = await finishGoogleMeetConnection(id);
        if (active && connected) setRecord({ orgId: id, status: connected });
      } catch (error) {
        if (active) setConnectionError(message(error));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [orgId]);

  return {
    status: orgId && record?.orgId === orgId ? record.status : undefined,
    connectionError,
    loading,
    onChange: (status: GoogleMeetStatus) => { if (orgId) setRecord({ orgId, status }); },
  };
}

export function GoogleMeetPilot({ orgId, status, onChange, connectionError, surface = 'smart-flow' }: {
  orgId: string;
  status: GoogleMeetStatus;
  onChange: (status: GoogleMeetStatus) => void;
  connectionError?: string;
  surface?: GoogleMeetSurface;
}) {
  const [domains, setDomains] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!status.available && !status.account_email) return null;

  async function update(operation: () => Promise<GoogleMeetStatus | void>) {
    setBusy(true);
    setError('');
    try {
      const nextStatus = await operation();
      if (nextStatus) {
        onChange(nextStatus);
        setConsent(false);
        setDomains('');
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  function connect() {
    void update(async () => {
      const proof = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const hashed = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof));
      const { url } = await googleMeetService.connect(orgId, base64url(new Uint8Array(hashed)), surface);
      sessionStorage.setItem(proofKey(orgId), proof);
      window.location.assign(url);
    });
  }

  return (
    <section className="my-3 rounded-xl border bg-card px-4 py-3" aria-label="Google Meet pilot">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 rounded-lg bg-muted p-2 text-muted-foreground"><Video className="size-4" aria-hidden="true" /></div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Google Meet</h2>
            <p className="break-words text-xs text-muted-foreground" role="status">
              {status.account_email
                ? `${status.account_email} · ${status.reconnect_required ? 'Reconnect required' : status.enabled && status.available && status.extraction_ready ? 'Capture on' : 'Capture paused'}`
                : 'Capture requests from new transcripts of customer calls you host.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {status.available && (!status.account_email || status.reconnect_required) && (
            <Button size="sm" variant="outline" disabled={busy} onClick={connect}>
              {status.reconnect_required ? 'Reconnect' : 'Connect Google account'}
            </Button>
          )}
          {status.enabled && (
            <Button size="sm" variant="outline" disabled={busy}
              onClick={() => void update(() => googleMeetService.setCapture(orgId, false, []))}>Pause capture</Button>
          )}
          {status.account_email && (
            <Button size="sm" variant="ghost" disabled={busy}
              onClick={() => void update(() => googleMeetService.disconnect(orgId))}>Disconnect</Button>
          )}
        </div>
      </div>

      {status.account_email && !status.enabled && !status.reconnect_required && (
        status.available && status.extraction_ready ? (
          <form className="mt-3 space-y-2 border-t pt-3 text-xs" onSubmit={(event) => {
            event.preventDefault();
            if (!consent) return;
            const internal = domains.split(',').map(domain => domain.trim().toLowerCase()).filter(Boolean);
            void update(() => googleMeetService.setCapture(orgId, true, internal));
          }}>
            <label className="block space-y-1">
              <span>Additional internal email domains</span>
              <input className="block w-full max-w-sm rounded-md border bg-background px-2 py-1.5" disabled={busy}
                value={domains} onChange={event => setDomains(event.target.value)} placeholder="Separate domains with commas" />
            </label>
            <p className="text-muted-foreground">Already excluded: {status.internal_domains.join(', ')}</p>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} />
              <span>I have permission to process eligible calls and have included all internal domains. Faddy sends verified external attendees’ speech to Gemini to extract requests. Drafts and quotes are visible to this workspace’s admins and owners and expire after 30 days.</span>
            </label>
            <Button size="sm" type="submit" disabled={!consent || busy}>{busy ? 'Saving…' : 'Enable capture'}</Button>
          </form>
        ) : <p className="mt-2 text-xs text-muted-foreground">Transcript capture is awaiting approval for this deployment.</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Faddy uses Google Workspace data in accordance with Google’s Limited Use requirements.{' '}
        <Link href="/policy/privacy" className="underline">Privacy policy</Link>
      </p>
      {(error || connectionError) && <p role="alert" className="mt-2 text-xs text-destructive">{error || connectionError}</p>}
    </section>
  );
}
