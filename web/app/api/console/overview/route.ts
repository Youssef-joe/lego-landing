import { serverError, withConsole } from '@/lib/console/auth';
import { overview } from '@/lib/console/views';

export const dynamic = 'force-dynamic';

/** Everything the portfolio page shows, in one request. */
export async function GET(req: Request) {
  return withConsole(req, false, async () => {
    try {
      return Response.json(await overview());
    } catch (e) {
      return serverError('overview', e);
    }
  });
}
