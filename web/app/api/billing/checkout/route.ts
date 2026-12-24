import { consoleGuard } from '@/lib/console/auth';
import { getBilling, planOf } from '@/lib/billing/plan';
import { createCheckout, createPortal, MAX_SEATS, StripeError } from '@/lib/billing/stripe';

export const dynamic = 'force-dynamic';

/**
 * Starts the Team plan for the signed-in workspace: a Stripe Checkout with a
 * 14-day trial. A workspace already on Team is sent to the billing portal
 * instead, so it can never hold two subscriptions.
 */
export async function POST(req: Request) {
  const a = await consoleGuard(req, true);
  if (a instanceof Response) {
    return a.status === 401 ? Response.json({ error: 'Sign in to your free workspace first.', signIn: '/console?next=/pricing' }, { status: 401 }) : a;
  }
  const body = (await req.json().catch(() => ({}))) as { seats?: unknown };
  const seats = Math.floor(Number(body.seats ?? 1));
  if (!Number.isFinite(seats) || seats < 1 || seats > MAX_SEATS) {
    return Response.json({ error: `Choose between 1 and ${MAX_SEATS} developers.` }, { status: 400 });
  }
  const origin = new URL(req.url).origin;
  try {
    const billing = await getBilling(a.tenant);
    if (billing && planOf(billing).plan === 'team') {
      return Response.json({ url: await createPortal(billing.customerId, origin), alreadyOnTeam: true });
    }
    const url = await createCheckout({
      workspaceId: a.tenant,
      workspaceName: a.workspace?.name ?? 'BricoWerx',
      seats,
      origin,
      customerId: billing?.customerId,
    });
    return Response.json({ url });
  } catch (e) {
    if (e instanceof StripeError) return Response.json({ error: e.message }, { status: e.status });
    console.error('[billing] checkout failed:', e);
    return Response.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
  }
}
