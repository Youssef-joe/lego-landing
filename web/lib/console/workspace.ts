import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import * as db from './kv';
import { deleteAllData } from './store';
import { inTenant, OWNER } from './tenant';

/**
 * Free workspaces. Anyone can make one from /console and gets a single key,
 * shown once: `bwx_<id>_<secret>`. The key signs in to the dashboard, sends
 * reports to /api/console/ingest and unlocks the console tools of /api/mcp.
 * Only a SHA-256 of the secret is stored.
 */

export type Workspace = { id: string; name: string; createdAt: string; keyHash: string };
export type PublicWorkspace = Omit<Workspace, 'keyHash'>;

export const WS_COOKIE = 'bwx_ws';
const PER_IP_PER_DAY = 3;
const PER_DAY = 300;

export class WorkspaceError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

const metaKey = (id: string) => `wsmeta:${id}`;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Signs session cookies. Derived from ADMIN_TOKEN unless CONSOLE_SESSION_SECRET is set. */
function sessionSecret(): string {
  const own = process.env['CONSOLE_SESSION_SECRET'] ?? '';
  if (own.length >= 16) return own;
  const admin = process.env['ADMIN_TOKEN'] ?? '';
  return admin ? createHmac('sha256', admin).update('bwx-workspace-sessions').digest('hex') : '';
}

export const workspacesEnabled = () => sessionSecret().length > 0;

const publicView = ({ keyHash: _k, ...w }: Workspace): PublicWorkspace => w;

function parseKey(key: string): { id: string; secret: string } | null {
  const m = /^bwx_([a-f0-9]{12})_([A-Za-z0-9_-]{43})$/.exec(key.trim());
  return m ? { id: m[1]!, secret: m[2]! } : null;
}

export const looksLikeWorkspaceKey = (key: string) => parseKey(key) !== null;

/** The workspace a key opens, or null. */
export async function workspaceForKey(key: string): Promise<Workspace | null> {
  const k = parseKey(key);
  if (!k) return null;
  const w = await db.get<Workspace>(metaKey(k.id));
  return w && same(w.keyHash, sha(k.secret)) ? w : null;
}

export async function createWorkspace(rawName: string, who: string): Promise<{ workspace: PublicWorkspace; key: string }> {
  if (!workspacesEnabled()) throw new WorkspaceError('Workspaces are not switched on for this site yet.', 503);
  const name = rawName.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) throw new WorkspaceError('Give the workspace a name, like your team or company.');

  const day = new Date().toISOString().slice(0, 10);
  if ((await db.incr(`wscreate:ip:${who}:${day}`, 86400)) > PER_IP_PER_DAY) {
    throw new WorkspaceError(`That’s ${PER_IP_PER_DAY} new workspaces from here today. Sign in to one you made with its key.`, 429);
  }
  if ((await db.incr(`wscreate:all:${day}`, 86400)) > PER_DAY) {
    throw new WorkspaceError('Too many new workspaces today. Try again tomorrow.', 429);
  }

  const id = randomBytes(6).toString('hex');
  const secret = randomBytes(32).toString('base64url');
  const w: Workspace = { id, name, createdAt: new Date().toISOString(), keyHash: sha(secret) };
  await db.set(metaKey(id), w);
  return { workspace: publicView(w), key: `bwx_${id}_${secret}` };
}

/** A new key for the workspace. The old key and every signed-in browser stop working. */
export async function rotateKey(id: string): Promise<string> {
  const w = await db.get<Workspace>(metaKey(id));
  if (!w) throw new WorkspaceError('Workspace not found.', 404);
  const secret = randomBytes(32).toString('base64url');
  await db.set(metaKey(id), { ...w, keyHash: sha(secret) });
  return `bwx_${id}_${secret}`;
}

export async function deleteWorkspace(id: string) {
  if (id === OWNER) throw new WorkspaceError('The owner workspace cannot be deleted.', 403);
  await inTenant(id, () => deleteAllData());
  await db.del(metaKey(id));
}

// ---------- sessions ----------

const sign = (w: Workspace) => createHmac('sha256', sessionSecret()).update(`${w.id}:${w.keyHash}`).digest('base64url');

export function sessionCookie(w: Workspace) {
  const secure = process.env['NODE_ENV'] === 'production' ? '; Secure' : '';
  return `${WS_COOKIE}=${w.id}.${sign(w)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${secure}`;
}

export const clearWorkspaceCookie = () => `${WS_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

/** The workspace this browser is signed in to, or null. */
export async function workspaceFromCookie(req: Request): Promise<Workspace | null> {
  if (!workspacesEnabled()) return null;
  const raw = (req.headers.get('cookie') ?? '')
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${WS_COOKIE}=`))
    ?.slice(WS_COOKIE.length + 1);
  const m = raw ? /^([a-f0-9]{12})\.([A-Za-z0-9_-]+)$/.exec(raw) : null;
  if (!m) return null;
  const w = await db.get<Workspace>(metaKey(m[1]!));
  return w && same(m[2]!, sign(w)) ? w : null;
}

export { publicView };
