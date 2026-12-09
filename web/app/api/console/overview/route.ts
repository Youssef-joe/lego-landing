import { adminGuard, serverError } from '@/lib/console/auth';
import { overview } from '@/lib/console/views';

export const dynamic = 'force-dynamic';

/** Everything the portfolio page shows, in one request. */
export async function GET(req: Request) {
  const denied = adminGuard(req);
  if (denied) return denied;
  try {
    return Response.json(await overview());
  } catch (e) {
    return serverError('overview', e);
  }
}
