import api from '@/lib/api';

function connectionPath(orgId: string) {
  return `/api/orgs/${encodeURIComponent(orgId)}/integrations/zapier`;
}

export interface ZapierHookSummary {
  id: string;
  name: string;
}

async function getStatus(orgId: string) {
  const response = await api.get<{ data: { activeConnections: number; legacyHooks?: ZapierHookSummary[] } }>(
    connectionPath(orgId),
  );
  const { activeConnections, legacyHooks = [] } = response.data.data;
  return { activeConnections, legacyHooks };
}

export const zapierConnection = {
  getStatus,

  async getActiveCount(orgId: string): Promise<number> {
    return (await getStatus(orgId)).activeConnections;
  },

  async disconnect(orgId: string): Promise<void> {
    await api.delete(connectionPath(orgId));
  },
};
