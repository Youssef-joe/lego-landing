import { FetchError, LimitError } from '@/lib/check/run';
import { serverError, withConsole } from '@/lib/console/auth';
import { LimitReached } from '@/lib/console/store';
import { ActionError, checkAccessibilityNow } from '@/lib/console/views';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ctx = { params: Promise<{ slug: string }> };

/** Checks the project's live address against WCAG 2.2 and stores the result. */
export async function POST(req: Request, { params }: Ctx) {
  return withConsole(req, true, async () => {
    const { slug } = await params;
    try {
      return Response.json({ ok: true, ...(await checkAccessibilityNow(slug)) });
    } catch (e) {
      if (e instanceof ActionError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof LimitError) return Response.json({ error: e.message }, { status: 429 });
      if (e instanceof FetchError) return Response.json({ error: e.message }, { status: 422 });
      if (e instanceof LimitReached) return Response.json({ error: e.message }, { status: 403 });
      return serverError('check', e);
    }
  });
}
