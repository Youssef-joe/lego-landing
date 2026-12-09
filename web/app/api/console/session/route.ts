import { sessionAccess } from '@/lib/console/auth';
import { clearWorkspaceCookie, sessionCookie, workspaceForKey, workspacesEnabled } from '@/lib/console/workspace';
import { clearSessionCookie } from '@/lib/waitlist/admin-auth';

export const dynamic = 'force-dynamic';

/** Who this browser is signed in as: the owner, a workspace, or nobody. */
export async function GET(req: Request) {
  const a = await sessionAccess(req);
  return Response.json({ authed: !!a, role: a?.role ?? null, workspace: a?.workspace ?? null, workspacesEnabled: workspacesEnabled() });
}

/** Signs in to a workspace with its key: { key }. */
export async function POST(req: Request) {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return Response.json({ error: 'Send JSON.' }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const key = typeof body?.key === 'string' ? body.key : '';
  const w = key ? await workspaceForKey(key) : null;
  if (!w) return Response.json({ error: 'That key doesn’t open a workspace. Check you copied all of it.' }, { status: 401 });
  const res = Response.json({ ok: true, workspace: { id: w.id, name: w.name, createdAt: w.createdAt } });
  res.headers.append('set-cookie', sessionCookie(w));
  return res;
}

/** Signs out of the console, owner and workspace alike. */
export async function DELETE() {
  const res = Response.json({ ok: true });
  res.headers.append('set-cookie', clearWorkspaceCookie());
  res.headers.append('set-cookie', clearSessionCookie());
  return res;
}
