import api from '@/lib/api';

export type GoogleMeetSurface = 'smart-flow' | 'integrations';

export interface GoogleMeetStatus {
  available: boolean;
  extraction_ready: boolean;
  account_email: string | null;
  enabled: boolean;
  reconnect_required: boolean;
  internal_domains: string[];
  include_unverified_speakers?: boolean;
  history_import_status?: 'queued' | 'running' | 'completed' | 'failed' | null;
}

export interface MeetingReference {
  url: string;
  started_at: string;
  calendar_verification?: 'missing';
  speaker?: MeetSpeaker;
}

export interface GoogleMeetFeedback {
  id: string;
  suggested_title: string;
  source_text: string;
  meet_reference: MeetingReference;
}

export interface MeetSpeaker {
  google_user_id: string | null;
  display_name: string;
  verification: 'anonymous' | 'unverified_customer' | 'verified_by_mapping';
}
export interface MeetTrackedUser { id: string; display_name: string | null; email: string | null }
interface SpeakerMapping {
  classification: 'internal' | 'customer' | null;
  mapping: { kind: 'internal' | 'customer'; tracked_user_id: string | null } | null;
  tracked_user: MeetTrackedUser | null;
}
export const meetSpeakerLabel = (speaker: MeetSpeaker) => speaker.verification === 'anonymous' ? 'Unknown speaker'
  : speaker.verification === 'verified_by_mapping' ? 'Verified by saved mapping' : 'Unverified customer';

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
  async setUnverifiedSpeakers(orgId: string, enabled: boolean) {
    return (await api.patch<GoogleMeetStatus>(`${path(orgId)}/unverified-speakers`, { enabled, consent: enabled })).data;
  },
  async getSpeakerMapping(orgId: string, id: string) {
    return (await api.get<SpeakerMapping>(`${path(orgId)}/suggestions/${id}/speaker-mapping`)).data;
  },
  async setSpeakerMapping(orgId: string, id: string, kind: 'customer' | 'internal', trackedUserId?: string) {
    await api.put(`${path(orgId)}/suggestions/${id}/speaker-mapping`, { kind, tracked_user_id: trackedUserId });
  },
  async unlinkSpeaker(orgId: string, id: string) {
    await api.delete(`${path(orgId)}/suggestions/${id}/speaker-mapping`);
  },
  async findTrackedUser(orgId: string, email: string) {
    return (await api.get<{ tracked_user: MeetTrackedUser | null }>(`${path(orgId)}/tracked-user`, { params: { email } })).data.tracked_user;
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
