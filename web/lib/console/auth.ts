import { timingSafeEqual } from 'node:crypto';
import { isAdminRequest } from '@/lib/waitlist/admin-auth';
import { LimitReached } from './store';
import { inTenant, OWNER } from './tenant';
import { publicView, workspaceForKey, workspaceFromCookie, type PublicWorkspace } from './workspace';

/** Who is asking, and which workspace their request reads and writes. */
export type Access = { tenant: string; role: 'owner' | 'workspace'; workspace?: PublicWorkspace };

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const bearer = (req: Request) => {
  const h = req.headers.get('authorization') ?? '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
};

/**
 * A bearer token: the owner's env token (CONSOLE_INGEST_TOKEN for reports,
 * CONSOLE_MCP_TOKEN for MCP), or any workspace key. 'none' when no
 * Authorization header was sent, null when the token is wrong.
 */
export async function bearerAccess(req: Request, ownerEnv: 'CONSOLE_INGEST_TOKEN' | 'CONSOLE_MCP_TOKEN'): Promise<Access | null | 'none'> {
  if (!req.headers.get('authorization')) return 'none';
  const token = bearer(req);
  if (!token) return null;
  const expected = process.env[ownerEnv] ?? '';
  if (expected.length >= 16 && same(token, expected)) return { tenant: OWNER, role: 'owner' };
  const w = await workspaceForKey(token);
  return w ? { tenant: w.id, role: 'workspace', workspace: publicView(w) } : null;
}

/** The dashboard session: the owner's admin cookie, else a workspace cookie. */
export async function sessionAccess(req: Request): Promise<Access | null> {
  if (isAdminRequest(req)) return { tenant: OWNER, role: 'owner' };
  const w = await workspaceFromCookie(req);
  return w ? { tenant: w.id, role: 'workspace', workspace: publicView(w) } : null;
}

export const unauthorized = () => Response.json({ error: 'Unauthorized.' }, { status: 401 });

/**
 * Admin reads need the session cookie. Admin writes also need a JSON body:
 * a cross-site form can't send one without a CORS preflight, which this site
 * never grants, so the cookie alone can't be ridden from another origin.
 */
export async function consoleGuard(req: Request, write = false): Promise<Access | Response> {
  const a = await sessionAccess(req);
  if (!a) return unauthorized();
  if (write && !(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'Send JSON.' }, { status: 415 });
  }
  return a;
}

/** Runs a dashboard route inside the signed-in workspace. */
export async function withConsole(req: Request, write: boolean, fn: (a: Access) => Promise<Response>): Promise<Response> {
  const a = await consoleGuard(req, write);
  if (a instanceof Response) return a;
  return inTenant(a.tenant, () => fn(a));
}

export function serverError(where: string, e: unknown) {
  if (e instanceof LimitReached) return Response.json({ error: e.message }, { status: 403 });
  console.error(`[console] ${where} failed:`, e);
  return Response.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
}
