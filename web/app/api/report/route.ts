import { workspaceForKey } from '@/lib/console/workspace';
import { MAX_BYTES, parseReport, ReportInvalid } from '@/lib/report/schema';
import { overDailyLimit, saveReport } from '@/lib/report/store';

export const dynamic = 'force-dynamic';

/**
 * `brico dupes --share` uploads a Duplicate Feature Report here with the
 * workspace key, and gets back a link to share: /r/<id>.
 */
export async function POST(req: Request) {
  const h = req.headers.get('authorization') ?? '';
  const key = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  const w = key.startsWith('bwx_') ? await workspaceForKey(key) : null;
  if (!w) {
    return Response.json(
      { error: 'Sharing needs a workspace key. Create a free workspace at https://www.bricowerx.com/console, then run `brico login <key>`.' },
      { status: 401 },
    );
  }
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BYTES) return Response.json({ error: 'That report is larger than 256 KB.' }, { status: 413 });
  let report;
  try {
    report = parseReport(JSON.parse(raw));
  } catch (e) {
    const msg = e instanceof ReportInvalid ? e.message : 'That isn’t valid JSON.';
    return Response.json({ error: `Report rejected: ${msg}.` }, { status: 400 });
  }
  if (await overDailyLimit(w.id)) return Response.json({ error: 'That’s 20 shared reports from this workspace today. Try again tomorrow.' }, { status: 429 });
  const id = await saveReport(w.id, report);
  const origin = process.env['NODE_ENV'] === 'production' ? 'https://www.bricowerx.com' : new URL(req.url).origin;
  return Response.json({ id, url: `${origin}/r/${id}` }, { status: 201 });
}
