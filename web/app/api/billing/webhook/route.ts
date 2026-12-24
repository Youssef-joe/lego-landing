import { saveSubscription } from '@/lib/billing/plan';
import { APP, getSubscription, verifyEvent } from '@/lib/billing/stripe';

export const dynamic = 'force-dynamic';

type Event = { id: string; type: string; data: { object: Record<string, any> } };

/**
 * Stripe → BricoWerx. The account is shared with other ScienceWerx apps, so
 * only objects tagged metadata.app = "bricowerx" are acted on; the rest get
 * a 200 and are ignored. Subscriptions are re-read from Stripe, so an event
 * arriving out of order can't leave a stale status behind.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const event = verifyEvent<Event>(raw, req.headers.get('stripe-signature'), process.env['STRIPE_WEBHOOK_SECRET'] ?? '');
  if (!event) return Response.json({ error: 'Bad signature.' }, { status: 400 });

  const obj = event.data?.object ?? {};
  try {
    if (event.type === 'checkout.session.completed') {
      if (obj['metadata']?.app !== APP || typeof obj['subscription'] !== 'string') return Response.json({ ignored: true });
      const ws = await saveSubscription(await getSubscription(obj['subscription']));
      return Response.json({ ok: true, workspace: ws });
    }
    if (event.type.startsWith('customer.subscription.')) {
      if (obj['metadata']?.app !== APP) return Response.json({ ignored: true });
      const ws = await saveSubscription(await getSubscription(String(obj['id'])));
      return Response.json({ ok: true, workspace: ws });
    }
    return Response.json({ ignored: true });
  } catch (e) {
    // A 500 makes Stripe retry, which is what we want for a storage or network blip.
    console.error(`[billing] webhook ${event.type} ${event.id} failed:`, e);
    return Response.json({ error: 'Not stored; retry.' }, { status: 500 });
  }
}


