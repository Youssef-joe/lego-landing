import { workspacePlan } from '@/lib/billing/plan';
import { publicView, workspaceForKey } from '@/lib/console/workspace';

export const dynamic = 'force-dynamic';

/**
 * Which workspace a key opens: `Authorization: Bearer bwx_…`. Other BricoWerx
 * services call this to accept a workspace key without holding the Console's
 * data (the Builder's model gateway, for `brico login`). It answers only for
 * workspace keys, never the owner's env tokens, and sets no cookie. `plan` is
 * what the CLI checks before Team commands (find, reuse, fleet, team).
 */
export async function GET(req: Request) {
  const h = req.headers.get('authorization') ?? '';
  const key = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  const w = key.startsWith('bwx_') ? await workspaceForKey(key) : null;
  if (!w) return Response.json({ error: 'That key doesn’t open a workspace.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  const { id, name } = publicView(w);
  const { plan, status, seats, trialEnd, periodEnd } = await workspacePlan(id);
  return Response.json(
    { workspace: { id, name }, plan: { plan, status, seats, trialEnd, periodEnd } },
    { headers: { 'cache-control': 'no-store' } },
  );
}
