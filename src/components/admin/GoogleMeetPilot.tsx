'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  IntegrationCardAdd, IntegrationCardConnected, IntegrationDisconnectButton,
  IntegrationPopoverSection, SmartFlowSourceTile,
} from '@/components/admin/IntegrationCard';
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

  const onChange = useCallback((status: GoogleMeetStatus) => {
    if (orgId) setRecord({ orgId, status });
  }, [orgId]);

  return {
    status: orgId && record?.orgId === orgId ? record.status : undefined,
    connectionError,
    loading,
    onChange,
  };
}

export function GoogleMeetPilot({ orgId, status, onChange, connectionError, surface = 'smart-flow', limitReached = false }: {
  orgId: string;
  status: GoogleMeetStatus;
  onChange: (status: GoogleMeetStatus) => void;
  connectionError?: string;
  surface?: GoogleMeetSurface;
  limitReached?: boolean;
}) {
  const [domains, setDomains] = useState('');
  const [consent, setConsent] = useState(false);
  const [historyConsent, setHistoryConsent] = useState(false);
  const [fallbackConsent, setFallbackConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const historyStatus = status.history_import_status;
  const historyPending = historyStatus === 'queued' || historyStatus === 'running';

  useEffect(() => {
    if (!historyPending || busy) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await googleMeetService.getStatus(orgId);
        if (active) {
          setError('');
          onChange(next);
        }
      } catch {
        if (active) setError('Could not refresh import status. Trying again…');
      }
      if (active) timer = setTimeout(refresh, 5000);
    }
    timer = setTimeout(refresh, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [busy, historyPending, orgId, onChange]);

  if (!status.available && !status.account_email) return null;

  async function update(operation: () => Promise<GoogleMeetStatus | void>) {
    setBusy(true);
    setError('');
    try {
      const nextStatus = await operation();
      if (nextStatus) {
        onChange(nextStatus);
        setConsent(false);
        setHistoryConsent(false);
        setFallbackConsent(false);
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

  const brandColor = '#F9AB00';
  const icon = (
    <img src="https://knowledge.workspace.google.com/static/images/icons/product/meet.svg"
      alt="" width={20} height={20} referrerPolicy="no-referrer" className="h-5 w-5 object-contain" />
  );
  const feedback = error || connectionError;
  if (!status.account_email) {
    return (
      <div className={surface === 'smart-flow' ? 'grid' : undefined} aria-label="Google Meet pilot" role="region">
        {surface === 'smart-flow' ? (
          <SmartFlowSourceTile name="Google Meet" icon={icon} brandColor={brandColor} onConnect={connect} disabled={busy || limitReached} />
        ) : (
          <IntegrationCardAdd name="Google Meet" icon={icon} brandColor={brandColor} onConnect={connect} disabled={busy || limitReached}
            description="Capture requests from new transcripts of customer calls you host." />
        )}
        {feedback && <p role="alert" className="text-xs text-destructive">{feedback}</p>}
      </div>
    );
  }

  const capturing = status.enabled && status.available && status.extraction_ready;
  const settings = (
    <IntegrationPopoverSection label="Transcript capture">
      <p className="intg-desc">Google Meet creates drafts for manual review in Smart Flow.</p>
      {status.enabled && (
        <Button size="sm" variant="outline" disabled={busy}
          onClick={() => void update(() => googleMeetService.setCapture(orgId, false, []))}>Pause capture</Button>
      )}
      {status.available && status.reconnect_required && (
        <Button size="sm" variant="outline" disabled={busy} onClick={connect}>Reconnect</Button>
      )}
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
      {(capturing || status.include_unverified_speakers) && (
        <div className="mt-3 space-y-2 border-t pt-3 text-xs">
          <p className="font-medium">Meetings without a Calendar event</p>
          {status.include_unverified_speakers ? (
            <>
              <p>Drafts already captured stay reviewable after you turn this off.</p>
              <Button size="sm" variant="outline" disabled={busy}
                onClick={() => void update(() => googleMeetService.setUnverifiedSpeakers(orgId, false))}>
                Stop including unverified speakers
              </Button>
            </>
          ) : (
            <>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={fallbackConsent} disabled={busy}
                  onChange={event => setFallbackConsent(event.target.checked)} />
                <span>I have permission for Faddy to send speech from attendees whose affiliation is unknown to Gemini. This applies to automatic capture and 10-day imports. Drafts require admin review.</span>
              </label>
              <Button size="sm" variant="outline" disabled={!fallbackConsent || busy}
                onClick={() => void update(() => googleMeetService.setUnverifiedSpeakers(orgId, true))}>
                Include unverified speakers
              </Button>
            </>
          )}
        </div>
      )}
      {capturing && (
        <form className="mt-3 space-y-2 border-t pt-3 text-xs" onSubmit={event => {
          event.preventDefault();
          if (historyConsent && !historyPending) void update(() => googleMeetService.importHistory(orgId));
        }}>
          {historyStatus && (
            <p role="status">
              {historyStatus === 'queued' && 'Import queued for the next scheduled check.'}
              {historyStatus === 'running' && 'Checking the past 10 days for eligible transcripts…'}
              {historyStatus === 'completed' && 'Import complete. Review any new drafts in Smart Flow.'}
              {historyStatus === 'failed' && 'Import could not finish. You can retry without duplicating completed drafts.'}
            </p>
          )}
          {!historyPending && (
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={historyConsent} onChange={event => setHistoryConsent(event.target.checked)} disabled={busy} />
              <span>I have permission to process eligible calls from the past 10 days.</span>
            </label>
          )}
          <Button size="sm" variant="outline" type="submit" disabled={!historyConsent || historyPending || busy}>
            Import past 10 days
          </Button>
          <div><Link className="underline" href="/admin/autopilot">Review drafts in Smart Flow</Link></div>
        </form>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Faddy uses Google Workspace data in accordance with Google’s Limited Use requirements.{' '}
        <Link href="/policy/privacy" className="underline">Privacy policy</Link>
      </p>
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </IntegrationPopoverSection>
  );

  return (
    <section aria-label="Google Meet pilot">
      <IntegrationCardConnected name="Google Meet" icon={icon} brandColor={brandColor}
        status={status.reconnect_required ? 'error' : capturing ? 'active' : null}
        statusText={status.reconnect_required ? 'Reconnect required' : capturing ? 'Capture on' : 'Capture paused'}
        subtitle={status.account_email} settingsContent={settings}
        tag={<span className="integrations-tag">Source</span>}
        footerContent={<IntegrationDisconnectButton onClick={() => void update(() => googleMeetService.disconnect(orgId))}
          loading={busy} />} />
      {connectionError && <p role="alert" className="text-xs text-destructive">{connectionError}</p>}
    </section>
  );
}
