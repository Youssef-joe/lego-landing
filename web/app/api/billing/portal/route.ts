import { consoleGuard } from '@/lib/console/auth';
import { getBilling } from '@/lib/billing/plan';
import { createPortal, StripeError } from '@/lib/billing/stripe';

export const dynamic = 'force-dynamic';

/** Opens Stripe's billing portal: seats, card, invoices, cancel. */
export async function POST(req: Request) {
  const a = await consoleGuard(req, true);
  if (a instanceof Response) return a;
  const billing = await getBilling(a.tenant);
  if (!billing) return Response.json({ error: 'This workspace has no subscription yet.' }, { status: 404 });
  try {
    return Response.json({ url: await createPortal(billing.customerId, new URL(req.url).origin) });
  } catch (e) {
    if (e instanceof StripeError) return Response.json({ error: e.message }, { status: e.status });
    console.error('[billing] portal failed:', e);
    return Response.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
  }
}
