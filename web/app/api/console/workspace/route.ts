import { clientId } from '@/lib/check/run';
import { consoleGuard, serverError } from '@/lib/console/auth';
import { clearWorkspaceCookie, createWorkspace, deleteWorkspace, rotateKey, sessionCookie, workspaceForKey, WorkspaceError } from '@/lib/console/workspace';

export const dynamic = 'force-dynamic';

const isJson = (req: Request) => (req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json');
const fail = (e: unknown, where: string) =>
  e instanceof WorkspaceError ? Response.json({ error: e.message }, { status: e.status }) : serverError(where, e);

/** Makes a free workspace: { name }. Answers with its key, once, and signs this browser in. */
export async function POST(req: Request) {
  if (!isJson(req)) return Response.json({ error: 'Send JSON.' }, { status: 415 });
  const body = await req.json().catch(() => null);
  try {
    const { workspace, key } = await createWorkspace(typeof body?.name === 'string' ? body.name : '', clientId(req));
    const full = await workspaceForKey(key);
    const res = Response.json({ workspace, key });
    if (full) res.headers.append('set-cookie', sessionCookie(full));
    return res;
  } catch (e) {
    return fail(e, 'workspace create');
  }
}

/** { action: 'rotate' } issues a new key; the old one stops working everywhere. */
export async function PATCH(req: Request) {
  const a = await consoleGuard(req, true);
  if (a instanceof Response) return a;
  if (a.role !== 'workspace' || !a.workspace) return Response.json({ error: 'Only workspaces have keys. The owner uses the env tokens.' }, { status: 400 });
  const body = await req.json().catch(() => null);
  if (body?.action !== 'rotate') return Response.json({ error: 'Unknown action.' }, { status: 400 });
  try {
    const key = await rotateKey(a.workspace.id);
    const w = await workspaceForKey(key);
    const res = Response.json({ key });
    if (w) res.headers.append('set-cookie', sessionCookie(w));
    return res;
  } catch (e) {
    return fail(e, 'workspace rotate');
  }
}

/** Deletes the signed-in workspace and all its data: { confirm: <workspace name> }. */
export async function DELETE(req: Request) {
  const a = await consoleGuard(req, true);
  if (a instanceof Response) return a;
  if (a.role !== 'workspace' || !a.workspace) return Response.json({ error: 'The owner workspace cannot be deleted.' }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (body?.confirm !== a.workspace.name) return Response.json({ error: 'Type the workspace name to confirm.' }, { status: 400 });
  try {
    await deleteWorkspace(a.workspace.id);
    const res = Response.json({ ok: true });
    res.headers.append('set-cookie', clearWorkspaceCookie());
    return res;
  } catch (e) {
    return fail(e, 'workspace delete');
  }
}
