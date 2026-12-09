import { bearerAccess, serverError, unauthorized } from '@/lib/console/auth';
import { LimitReached } from '@/lib/console/store';
import { inTenant } from '@/lib/console/tenant';
import { normalize, ReportError } from '@/lib/console/normalize';
import { ingest } from '@/lib/console/store';

export const dynamic = 'force-dynamic';

// Vercel refuses request bodies over 4.5 MB before the function runs; say so plainly here too.
const MAX_BYTES = 4.5 * 1024 * 1024;

/**
 * Receives one report: brico guard/secure/seo --json, an Oversight export, or
 * a monitoring run. `?project=<slug>` names the project; without it the
 * report's own name is used. The token picks the workspace: a workspace key
 * from /console, or the owner's CONSOLE_INGEST_TOKEN.
 */
export async function POST(req: Request) {
  // The owner's CONSOLE_INGEST_TOKEN, or a workspace key from /console.
  const access = await bearerAccess(req, 'CONSOLE_INGEST_TOKEN');
  if (!access || access === 'none') return unauthorized();

  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) return Response.json({ error: 'Report is larger than 4.5 MB. Add a .bricoignore for vendored code, or send brico secure and brico seo reports separately.' }, { status: 413 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return Response.json({ error: 'Report is larger than 4.5 MB. Add a .bricoignore for vendored code, or send brico secure and brico seo reports separately.' }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Body is not JSON.' }, { status: 400 });
  }

  try {
    const project = new URL(req.url).searchParams.get('project') ?? undefined;
    const result = await inTenant(access.tenant, () => ingest(normalize(body), project));
    return Response.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof LimitReached) return Response.json({ error: e.message }, { status: 403 });
    if (e instanceof ReportError) return Response.json({ error: e.message }, { status: 422 });
    if (e instanceof Error && /project/i.test(e.message)) return Response.json({ error: e.message }, { status: 422 });
    return serverError('ingest', e);
  }
}
