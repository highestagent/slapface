/**
 * Public origin used in generated links (share pages, bot remix links, MCP render URLs):
 * an explicit base (PUBLIC_BASE_URL) wins, then the Vercel production/deployment host,
 * then the incoming request's origin.
 */
export function resolvePublicOrigin(
  requestUrl: string,
  configuredBase: string | undefined = process.env.PUBLIC_BASE_URL,
): string {
  const configured = (configuredBase ?? '').trim();
  if (configured) return configured.replace(/\/+$/, '');

  const vercelHost = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    ''
  ).trim();
  if (vercelHost) {
    return vercelHost.startsWith('http')
      ? vercelHost.replace(/\/+$/, '')
      : `https://${vercelHost.replace(/\/+$/, '')}`;
  }

  try {
    return new URL(requestUrl).origin;
  } catch {
    return 'http://localhost:3001';
  }
}
