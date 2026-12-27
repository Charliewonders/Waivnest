import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** Runs the real payment code against a stand-in for Stripe's API, with real signatures. */
const SECRET = 'whsec_local_test_only';
const seen: { path: string; body: URLSearchParams; key?: string }[] = [];
let server: Server;
let pay: typeof import('@/lib/payments'), service: typeof import('@/lib/service'), database: typeof import('@/lib/db');
const signer = new Stripe('sk_test_local');

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ path: `${req.method} ${req.url}`, body: new URLSearchParams(body), key: req.headers['idempotency-key'] as string | undefined });
      res.setHeader('content-type', 'application/json');
      const gift = new URLSearchParams(body).get('metadata[gift]');
      res.end(JSON.stringify({ id: `cs_test_${gift}`, object: 'checkout.session', url: `https://checkout.stripe.com/c/pay/cs_test_${gift}` }));
    });
  });
  await new Promise<void>((ok) => server.listen(0, ok));
  process.env.STRIPE_SECRET_KEY = 'sk_test_local';
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  process.env.STRIPE_TEST_HOST = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  [pay, service, database] = await Promise.all([import('@/lib/payments'), import('@/lib/service'), import('@/lib/db')]);
});
beforeEach(async () => {
  seen.length = 0;
  await database.db().unsafe('set search_path to waivnest; alter table ledger disable trigger all; truncate mails, mail_links, identity_checks, promises, gift_uses, payouts, covers, applications, gifts, ledger, webhook_events, settings, pets, users cascade; alter table ledger enable trigger all; reset search_path');
});
afterAll(async () => { await database.db().end(); server.close(); });

const send = (event: object) => {
  const body = JSON.stringify(event);
  return pay.handleWebhook(body, signer.webhooks.generateTestHeaderString({ payload: body, secret: SECRET }));
};
const event = (type: string, object: object, over: object = {}) => ({ id: `evt_${Math.random()}`, object: 'event', type, livemode: false, data: { object }, ...over });
const status = async (id: string) => (await database.db()`select status from waivnest.gifts where id = ${id}`)[0]!.status as string;

async function start(amountSen = 15000) {
  const g = await service.createGift({ amountSen, petId: null, donorName: '', utm: {} });
  const url = await pay.openCheckout({ ...g, amountSen, petName: 'Oyen' });
  return { ...g, url, session: { id: `cs_test_${g.id}`, object: 'checkout.session', metadata: { gift: g.id }, payment_status: 'paid', amount_total: amountSen, currency: 'myr', payment_intent: `pi_${g.id}` } };
}

describe('Stripe', () => {
  it('opens a ringgit checkout for the exact amount, once per gift', async () => {
    const g = await start();
    expect(g.url).toContain('checkout.stripe.com');
    const [call] = seen;
    expect(call!.path).toBe('POST /v1/checkout/sessions');
    expect(call!.body.get('line_items[0][price_data][unit_amount]')).toBe('15000');
    expect(call!.body.get('line_items[0][price_data][currency]')).toBe('myr');
    expect(call!.body.get('submit_type')).toBe('donate');
    expect(call!.key).toBe(`gift-${g.id}`);
  });
  it('counts a gift only after a signed message, and only once', async () => {
    const g = await start();
    expect(await status(g.id)).toBe('pending');
    const e = event('checkout.session.completed', g.session);
    await send(e); await send(e); await send({ ...e, id: 'evt_again' });
    expect(await status(g.id)).toBe('received');
    expect(await database.db()`select 1 from waivnest.ledger where kind = 'gift'`).toHaveLength(1);
  });
  it('refuses a message with a wrong or old signature', async () => {
    const g = await start();
    const body = JSON.stringify(event('checkout.session.completed', g.session));
    await expect(pay.handleWebhook(body, signer.webhooks.generateTestHeaderString({ payload: body, secret: 'whsec_other' }))).rejects.toThrow();
    await expect(pay.handleWebhook(body, signer.webhooks.generateTestHeaderString({ payload: body, secret: SECRET, timestamp: Math.floor(Date.now() / 1000) - 3600 }))).rejects.toThrow();
    await expect(pay.handleWebhook(body.replace('15000', '1'), signer.webhooks.generateTestHeaderString({ payload: body, secret: SECRET }))).rejects.toThrow();
    expect(await status(g.id)).toBe('pending');
  });
  it('ignores live messages on a test site, unpaid sessions and sessions from elsewhere', async () => {
    const g = await start();
    await send(event('checkout.session.completed', g.session, { livemode: true }));
    await send(event('checkout.session.completed', { ...g.session, payment_status: 'unpaid' }));
    await expect(send(event('checkout.session.completed', { ...g.session, id: 'cs_test_foreign' }))).rejects.toThrow();
    await expect(send(event('checkout.session.completed', { ...g.session, amount_total: 1 }))).rejects.toThrow();
    expect(await status(g.id)).toBe('pending');
  });
  it('takes a gift back out of the fund when the donor\u2019s bank reverses it', async () => {
    const g = await start();
    await send(event('checkout.session.completed', g.session));
    await send(event('charge.dispute.funds_withdrawn', { object: 'dispute', amount: 15000, payment_intent: `pi_${g.id}` }));
    expect(await status(g.id)).toBe('refunded');
    expect((await database.db()`select balance_sen::int as b from waivnest.ledger order by seq desc limit 1`)[0]!.b).toBe(0);
  });
  it('handles slow bank payments, failures and refunds', async () => {
    const slow = await start();
    await send(event('checkout.session.completed', { ...slow.session, payment_status: 'unpaid' }));
    await send(event('checkout.session.async_payment_succeeded', slow.session));
    expect(await status(slow.id)).toBe('received');
    await send(event('charge.refunded', { object: 'charge', refunded: false, amount_refunded: 4000, payment_intent: `pi_${slow.id}` }));
    expect(await status(slow.id)).toBe('received');
    const failed = await start();
    await send(event('checkout.session.async_payment_failed', failed.session));
    expect(await status(failed.id)).toBe('failed');
    await send(event('charge.refunded', { object: 'charge', refunded: true, amount_refunded: 15000, payment_intent: `pi_${slow.id}` }));
    expect(await status(slow.id)).toBe('refunded');
    expect((await database.db()`select balance_sen::int as b from waivnest.ledger order by seq desc limit 1`)[0]!.b).toBe(0);
  });
});
