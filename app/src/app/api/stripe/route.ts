import Stripe from 'stripe';
import { env } from '@/lib/env';
import { handleWebhook } from '@/lib/payments';

/** Stripe calls this after a payment. Unsigned or altered messages are refused. */
export async function POST(request: Request) {
  if (!env.stripeKey) return new Response('Payments are not set up', { status: 404 });
  const signature = request.headers.get('stripe-signature');
  const body = await request.text();
  if (!signature || body.length > 500_000) return new Response('Not accepted', { status: 400 });
  try {
    await handleWebhook(body, signature);
    return Response.json({ received: true });
  } catch (e) {
    if (e instanceof Stripe.errors.StripeSignatureVerificationError) return new Response('Not accepted', { status: 400 });
    console.error('stripe webhook', e);
    return new Response('Try again', { status: 500 });
  }
}
