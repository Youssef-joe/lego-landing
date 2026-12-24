import { sessionAccess } from '@/lib/console/auth';
import { workspacePlan } from '@/lib/billing/plan';

export const dynamic = 'force-dynamic';

/** The signed-in workspace's plan, for the Console and the pricing page. */
export async function GET(req: Request) {
  const a = await sessionAccess(req);
  const headers = { 'cache-control': 'no-store' };
  if (!a) return Response.json({ signedIn: false }, { headers });
  return Response.json({ signedIn: true, workspace: a.workspace?.name ?? 'Owner', ...(await workspacePlan(a.tenant)) }, { headers });
}
