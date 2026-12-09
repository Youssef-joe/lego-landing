import { serverError, withConsole } from '@/lib/console/auth';
import { ActionError, runScan } from '@/lib/console/views';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

/**
 * Starts the project's scan workflow on GitHub Actions. The workflow runs
 * brico and posts the reports back to /api/console/ingest, so results show
 * up here a few minutes later.
 */
export async function POST(req: Request, { params }: Ctx) {
  return withConsole(req, true, async () => {
    const { slug } = await params;
    try {
      const r = await runScan(slug);
      return Response.json({ ok: true, actionsUrl: r.actionsUrl });
    } catch (e) {
      if (e instanceof ActionError) return Response.json({ error: e.message }, { status: e.status });
      return serverError('run', e);
    }
  });
}
