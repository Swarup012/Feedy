const labels: Record<string, string> = {
  onboarding: 'Onboarding', feedback: 'Feedback', widgets: 'Widgets', roadmap: 'Roadmap', changelog: 'Changelog',
  automation: 'Automation', analytics: 'Analytics', integrations: 'Integrations', api_webhooks: 'API & webhooks',
  access_branding: 'Access & branding', billing: 'Billing', reliability: 'Reliability', usability: 'Usability',
  support_docs: 'Support & documentation', other: 'Other',
};
export function topicLabel(key: string) { return labels[key] || key.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()); }

export const weekLabel = (date: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
