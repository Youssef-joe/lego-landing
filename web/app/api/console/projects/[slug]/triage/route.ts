import { serverError, withConsole } from '@/lib/console/auth';
import { ActionError, triageFinding } from '@/lib/console/views';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

/**
 * Marks one finding: { key, state, note?, title? }. state null reopens it.
 * Accepted risks and false positives stop counting toward the score and stay
 * marked on later scans, because the finding key does not change.
 */
export async function POST(req: Request, { params }: Ctx) {
  return withConsole(req, true, async () => {
    const { slug } = await params;
    const body = await req.json().catch(() => null);
    try {
      const triage = await triageFinding(slug, {
        key: typeof body?.key === 'string' ? body.key : '',
        state: body?.state ?? null,
        note: typeof body?.note === 'string' ? body.note : '',
        title: typeof body?.title === 'string' ? body.title : undefined,
      });
      return Response.json({ ok: true, triage });
    } catch (e) {
      if (e instanceof ActionError) return Response.json({ error: e.message }, { status: e.status });
      return serverError('triage', e);
    }
  });
}
