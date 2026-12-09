import { timingSafeEqual } from 'node:crypto';
import { isAdminRequest } from '@/lib/waitlist/admin-auth';

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Reports are sent by CI and the monitor with `Authorization: Bearer $CONSOLE_INGEST_TOKEN`. */
export function ingestConfigured() {
  return (process.env['CONSOLE_INGEST_TOKEN'] ?? '').length >= 16;
}

export function isIngestRequest(req: Request) {
  const expected = process.env['CONSOLE_INGEST_TOKEN'] ?? '';
  if (expected.length < 16) return false;
  const h = req.headers.get('authorization') ?? '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  return token.length > 0 && same(token, expected);
}

export const unauthorized = () => Response.json({ error: 'Unauthorized.' }, { status: 401 });

/**
 * Admin reads need the session cookie. Admin writes also need a JSON body:
 * a cross-site form can't send one without a CORS preflight, which this site
 * never grants, so the cookie alone can't be ridden from another origin.
 */
export function adminGuard(req: Request, write = false): Response | null {
  if (!isAdminRequest(req)) return unauthorized();
  if (write && !(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'Send JSON.' }, { status: 415 });
  }
  return null;
}

export function serverError(where: string, e: unknown) {
  console.error(`[console] ${where} failed:`, e);
  return Response.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
}
