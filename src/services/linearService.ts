import api from '@/lib/api';

export interface LinearStatus {
  configured: boolean;
  status: 'active' | 'disconnected' | 'error' | null;
  workspace: string | null;
}

export interface LinearTeam {
  id: string;
  key: string;
  name: string;
}

export interface LinearPostIssue {
  issue: { identifier: string; url: string; state: string | null } | null;
  pending: boolean;
  enabled?: boolean;
}

const path = (orgId: string) => `/api/organizations/${orgId}/integrations/linear`;

export const linearService = {
  async getStatus(orgId: string) {
    const response = await api.get<{ data: LinearStatus }>(path(orgId));
    return response.data.data;
  },
  async disconnect(orgId: string) {
    await api.delete(path(orgId));
  },
  startConnect(orgId: string) {
    window.location.href = `${path(orgId)}/connect`;
  },
  async teams(orgId: string) {
    const response = await api.get<{ data: { teams: LinearTeam[] } }>(`${path(orgId)}/teams`);
    return response.data.data.teams;
  },
  async postIssue(orgId: string, postId: string, input?: {
    action: 'create' | 'link' | 'recover';
    teamId?: string;
    title?: string;
    description?: string;
    reference?: string;
  }) {
    const url = `${path(orgId)}/posts/${postId}/issue`;
    const response = input ? await api.post(url, input) : await api.get(url);
    return response.data.data as LinearPostIssue;
  },
};
