import api from '@/lib/api';

export type GoogleMeetSurface = 'smart-flow' | 'integrations';

export interface GoogleMeetStatus {
  available: boolean;
  extraction_ready: boolean;
  account_email: string | null;
  enabled: boolean;
  reconnect_required: boolean;
  internal_domains: string[];
  history_import_status?: 'queued' | 'running' | 'completed' | 'failed' | null;
}

export interface MeetingReference {
  url: string;
  started_at: string;
}

export interface GoogleMeetFeedback {
  id: string;
  suggested_title: string;
  source_text: string;
  meet_reference: MeetingReference;
}

const path = (orgId: string) => `/api/organizations/${orgId}/autopilot/google-meet`;

export const googleMeetService = {
  async getStatus(orgId: string) {
    return (await api.get<GoogleMeetStatus>(path(orgId))).data;
  },
  async connect(orgId: string, challenge: string, surface: GoogleMeetSurface) {
    return (await api.post<{ url: string }>(`${path(orgId)}/connect`, { challenge, origin: window.location.origin, surface })).data;
  },
  async complete(orgId: string, code: string, state: string, proof: string) {
    return (await api.post<GoogleMeetStatus>(`${path(orgId)}/complete`, { code, state, proof })).data;
  },
  async setCapture(orgId: string, enabled: boolean, domains: string[]) {
    return (await api.patch<GoogleMeetStatus>(path(orgId), { enabled, consent: enabled, internal_domains: domains })).data;
  },
  async importHistory(orgId: string) {
    return (await api.post<GoogleMeetStatus>(`${path(orgId)}/history-import`, { consent: true })).data;
  },
  async disconnect(orgId: string) {
    return (await api.delete<GoogleMeetStatus>(path(orgId))).data;
  },
  async feedback(orgId: string, postId?: string) {
    const { data } = await api.get<{ suggestions: GoogleMeetFeedback[] }>(`${path(orgId)}/feedback`, {
      params: { post_id: postId },
    });
    return Array.isArray(data?.suggestions) ? data.suggestions : [];
  },
};
