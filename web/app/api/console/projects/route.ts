import { serverError, withConsole } from '@/lib/console/auth';
import { addEvent, cleanProject, getProject, saveProject } from '@/lib/console/store';

export const dynamic = 'force-dynamic';

/** Adds a project before its first report arrives. */
export async function POST(req: Request) {
  return withConsole(req, true, async () => {
    const body = await req.json().catch(() => null);
    let p;
    try {
      p = cleanProject(body ?? {});
    } catch (e) {
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
    try {
      if (await getProject(p.slug)) return Response.json({ error: `A project called ${p.slug} already exists.` }, { status: 409 });
      await saveProject(p);
      await addEvent({ project: p.slug, level: 'info', text: `Project ${p.name} added` });
      return Response.json({ project: p });
    } catch (e) {
      return serverError('project create', e);
    }
  });
}
