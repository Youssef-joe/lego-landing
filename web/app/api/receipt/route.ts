import { workspaceForKey } from '@/lib/console/workspace';
import { MAX_BYTES, parseReceipt, ReceiptInvalid } from '@/lib/receipt/schema';
import { overReceiptLimit, saveReceipt } from '@/lib/receipt/store';

export const dynamic = 'force-dynamic';

/**
 * `brico receipt --share` uploads a reuse receipt here with the workspace key,
 * and gets back a link to send: /rc/<id>.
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
  if (Buffer.byteLength(raw) > MAX_BYTES) return Response.json({ error: 'That receipt is larger than 32 KB.' }, { status: 413 });
  let receipt;
  try {
    receipt = parseReceipt(JSON.parse(raw));
  } catch (e) {
    const msg = e instanceof ReceiptInvalid ? e.message : 'That isn’t valid JSON.';
    return Response.json({ error: `Receipt rejected: ${msg}.` }, { status: 400 });
  }
  if (await overReceiptLimit(w.id)) return Response.json({ error: 'That’s 50 shared receipts from this workspace today. Try again tomorrow.' }, { status: 429 });
  const id = await saveReceipt(w.id, receipt);
  const origin = process.env['NODE_ENV'] === 'production' ? 'https://www.bricowerx.com' : new URL(req.url).origin;
  return Response.json({ id, url: `${origin}/rc/${id}` }, { status: 201 });
}
