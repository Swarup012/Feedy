import api from '@/lib/api';

export type GitHubConnectionStatus = 'active' | 'disconnected' | 'error';

export interface GitHubStatus {
  connected: boolean;
  verified?: boolean;
  smart_flow_enabled?: boolean;
  project_management_enabled?: boolean;
  issues_write?: boolean;
  github_access_unavailable?: boolean;
  status: GitHubConnectionStatus | null;
  provider: string;
  provider_workspace_id: string | null;
  connected_at: string | null;
  updated_at: string | null;
}

export interface GitHubRepository {
  id: string;
  name: string;
  visibility: string;
}

export interface GitHubPostIssue {
  issue: {
    number: number;
    url: string;
    repository: string;
    state: 'open' | 'closed' | null;
    stateReason: 'completed' | 'not_planned' | 'duplicate' | null;
  } | null;
  pending: boolean;
  enabled?: boolean;
  repositoryId?: string;
}

export const githubService = {
  /**
   * Fetch GitHub connection status for an org (never includes tokens).
   */
  async getStatus(orgId: string) {
    const response = await api.get(
      `/api/organizations/${orgId}/integrations/github`
    );
    return response.data as {
      success: boolean;
      message: string;
      data: GitHubStatus;
    };
  },

  /**
   * Soft-disconnect GitHub (status = disconnected, row kept).
   * NOTE: This does NOT uninstall the App from GitHub — the user must do
   * that from GitHub's settings page.
   */
  async disconnect(orgId: string) {
    const response = await api.delete(
      `/api/organizations/${orgId}/integrations/github`
    );
    return response.data as {
      success: boolean;
      message: string;
      data: { status: string; provider: string; updated_at: string };
    };
  },

  /**
   * Start GitHub App installation — full browser navigation so GitHub
   * redirect works with cookies.
   */
  async setCapability(orgId: string, capability: 'smart-flow' | 'project-management', enabled: boolean) {
    await api.patch(`/api/organizations/${orgId}/integrations/github/capability`, { capability, enabled });
  },

  async repositories(orgId: string) {
    const res = await api.get<{ data: { repositories: GitHubRepository[]; canCreate: boolean } }>(
      `/api/organizations/${orgId}/integrations/github/repositories`,
    );
    return res.data.data;
  },

  async postIssue(orgId: string, postId: string, input?: {
    action: 'create' | 'link' | 'recover';
    repositoryId: string;
    title?: string;
    description?: string;
    reference?: string;
  }) {
    const path = `/api/organizations/${orgId}/integrations/github/posts/${postId}/issue`;
    const response = input ? await api.post(path, input) : await api.get(path);
    return response.data.data as GitHubPostIssue;
  },

  startConnect(orgId: string, capability: 'smart-flow' | 'project-management' = 'smart-flow') {
    window.location.href = `/api/organizations/${orgId}/integrations/github/connect?capability=${capability}`;
  },
};
