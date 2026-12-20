/** Public portal links from the app must use the active organization's host. */
export function publicPortalUrl(subdomain: string | null | undefined, path = "/feedback"): string | null {
  if (!subdomain || !/^[a-z0-9-]{1,63}$/.test(subdomain) || !path.startsWith("/")) {
    return null;
  }
  return `https://${subdomain}.faddy.online${path}`;
}
