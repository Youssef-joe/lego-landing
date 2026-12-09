import { isAdminRequest } from '@/lib/waitlist/admin-auth';
import { clientId, FetchError, LimitError, runCheck } from '@/lib/check/run';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Public: checks one website's SEO, AEO, security headers and TLS. Body: { url }. */
export async function POST(req: Request) {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'Send JSON: { "url": "example.com" }.' }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const url = typeof body?.url === 'string' ? body.url : '';
  try {
    const { report, cached } = await runCheck(url, isAdminRequest(req) ? null : clientId(req));
    return Response.json({ report, cached });
  } catch (e) {
    if (e instanceof LimitError) return Response.json({ error: e.message }, { status: 429 });
    if (e instanceof FetchError) return Response.json({ error: e.message }, { status: 422 });
    console.error('[check] failed:', e);
    return Response.json({ error: 'The check failed on our side. Try again.' }, { status: 500 });
  }
}
