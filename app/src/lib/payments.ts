import 'server-only';
import Stripe from 'stripe';
import { db } from './db';
import { env } from './env';
import { failGift, receiveGift, refundGift } from './service';

let client: Stripe | undefined;
export function stripe(): Stripe {
  if (!env.stripeKey) throw new Error('Stripe is not set up');
  if (!client) {
    const host = env.stripeHost && !env.live ? new URL(env.stripeHost) : null;
    client = new Stripe(env.stripeKey, {
      maxNetworkRetries: 2,
      timeout: 15_000,
      ...(host ? { host: host.hostname, port: Number(host.port), protocol: 'http' as const } : {}),
    });
  }
  return client;
}

/**
 * Opens Stripe's own payment page. The key belongs to the organisation that
 * holds the fund, so money goes straight to its account and never through us.
 * Payment methods (cards, FPX, GrabPay) follow the settings in that account.
 */
export async function openCheckout(gift: { id: string; token: string; amountSen: number; petName: string | null }): Promise<string> {
  const session = await stripe().checkout.sessions.create(
    {
      mode: 'payment',
      submit_type: 'donate',
      client_reference_id: gift.id,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'myr',
          unit_amount: gift.amountSen,
          product_data: {
            name: gift.petName ? `Adoption fee cover, ${gift.petName} first` : 'Adoption fee cover',
            description: 'Pays an adoption fee when a pet goes home. If this pet is not adopted in 30 days, it covers another.',
          },
        },
      }],
      metadata: { gift: gift.id },
      payment_intent_data: { metadata: { gift: gift.id } },
      success_url: `${env.siteUrl}/gift/${gift.token}`,
      cancel_url: `${env.siteUrl}/give?cancelled=1`,
      expires_at: Math.floor(Date.now() / 1000) + 3_600,
    },
    { idempotencyKey: `gift-${gift.id}` },
  );
  await db()`update waivnest.gifts set provider_ref = ${session.id} where id = ${gift.id}`;
  if (!session.url) throw new Error('Stripe did not return a payment page');
  return session.url;
}

/** The address of a payment page that was opened earlier, while it can still be paid. */
export async function checkoutUrl(sessionId: string): Promise<string | null> {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  return session.status === 'expired' ? null : session.url;
}

async function apply(session: Stripe.Checkout.Session): Promise<void> {
  const id = session.metadata?.gift;
  if (!id || session.payment_status !== 'paid') return;
  const [gift] = await db()`select 1 from waivnest.gifts where id = ${id} and provider = 'stripe' and provider_ref = ${session.id}`;
  if (!gift) throw new Error(`Stripe session ${session.id} does not belong to a gift here`);
  const intent = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
  await receiveGift(id, { amountSen: session.amount_total ?? -1, currency: session.currency ?? '', intent });
}

/** If Stripe's message is late, the receipt page asks Stripe directly. It never trusts the web address. */
export async function checkPending(giftId: string, sessionId: string): Promise<void> {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.gift === giftId) await apply(session);
}

async function giftOf(intent: string | { id: string } | null): Promise<{ id: string; amount_sen: number } | undefined> {
  const id = typeof intent === 'string' ? intent : intent?.id;
  if (!id) return undefined;
  return (await db()<{ id: string; amount_sen: number }[]>`select id, amount_sen from waivnest.gifts where payment_intent = ${id}`)[0];
}

/** Handles one signed message from Stripe. Each message is acted on once. */
export async function handleWebhook(body: string, signature: string): Promise<void> {
  const event = stripe().webhooks.constructEvent(body, signature, env.stripeWebhookSecret);
  if (event.livemode !== env.live) return;
  const [seen] = await db()`select 1 from waivnest.webhook_events where id = ${event.id}`;
  if (seen) return;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await apply(event.data.object);
      break;
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      if (event.data.object.metadata?.gift) await failGift(event.data.object.metadata.gift);
      break;
    case 'charge.refunded': {
      const gift = await giftOf(event.data.object.payment_intent);
      if (gift) await refundGift(gift.id, event.data.object.amount_refunded);
      break;
    }
    // The donor's bank has taken the money back.
    case 'charge.dispute.funds_withdrawn': {
      const gift = await giftOf(event.data.object.payment_intent);
      if (gift) await refundGift(gift.id, gift.amount_sen);
      break;
    }
  }
  // Recorded last, so a message that failed half way is tried again. Every step above is safe to repeat.
  await db()`insert into waivnest.webhook_events (id) values (${event.id}) on conflict do nothing`;
}
