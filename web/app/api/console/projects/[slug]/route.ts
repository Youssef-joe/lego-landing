import { serverError, withConsole } from '@/lib/console/auth';
import { addEvent, cleanProject, deleteProject, getProject, saveProject } from '@/lib/console/store';
import { projectDetail } from '@/lib/console/views';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

const notFound = () => Response.json({ error: 'No such project.' }, { status: 404 });

/** Everything the project page shows. */
export async function GET(req: Request, { params }: Ctx) {
  return withConsole(req, false, async () => {
    const { slug } = await params;
    try {
      const detail = await projectDetail(slug);
      return detail ? Response.json(detail) : notFound();
    } catch (e) {
      return serverError('project read', e);
    }
  });
}

/** Edits a project's settings. The slug never changes. */
export async function PATCH(req: Request, { params }: Ctx) {
  return withConsole(req, true, async () => {
    const { slug } = await params;
    const body = await req.json().catch(() => null);
    try {
      const existing = await getProject(slug);
      if (!existing) return notFound();
      let p;
      try {
        p = cleanProject({ ...existing, ...(body ?? {}), slug }, existing);
      } catch (e) {
        return Response.json({ error: (e as Error).message }, { status: 400 });
      }
      await saveProject(p);
      return Response.json({ project: p });
    } catch (e) {
      return serverError('project update', e);
    }
  });
}

/** Removes a project and everything stored for it. */
export async function DELETE(req: Request, { params }: Ctx) {
  return withConsole(req, true, async () => {
    const { slug } = await params;
    try {
      const p = await getProject(slug);
      if (!p) return notFound();
      await deleteProject(slug);
      await addEvent({ level: 'info', text: `Project ${p.name} removed` });
      return Response.json({ ok: true });
    } catch (e) {
      return serverError('project delete', e);
    }
  });
}
