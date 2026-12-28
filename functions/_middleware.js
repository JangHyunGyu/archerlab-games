const BLOCKED_EXACT = new Set([
  '/wrangler.toml',
  '/wrangler.game-api.toml',
  '/game-api-entry.js',
  '/game-api-worker.js',
  '/slimevolley/worker.js',
  '/slimevolley/wrangler.toml',
  '/package.json',
  '/package-lock.json',
]);
const BLOCKED_PREFIXES = ['/migrations/', '/scripts/', '/water-sort-src/', '/sound-review/', '/.'];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname.toLowerCase();
  if (
    BLOCKED_EXACT.has(path) ||
    BLOCKED_PREFIXES.some((p) => path.startsWith(p)) ||
    /\/\.[^/]+/.test(path) ||
    /^\/[^/]+\.md$/i.test(path)
  ) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  }
  return context.next();
}
