'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { askForLink, confirmEmail, join, recover, recoverByLink, requireAdmin, requireUser, sendConfirmation, signIn, signOut } from '@/lib/auth';
import { applyForm, check, emailForm, giftForm, joinForm, messageForm, newPasswordForm, pairForm, payPageForm, proofForm, petForm, promiseForm, recoverForm, signInForm, type FormState } from '@/lib/checks';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { limit, visitorOrNone } from '@/lib/limits';
import { mailOn, mayAsk, sendMail, tell } from '@/lib/mail';
import { improvements, patterns, percent, type Change } from '@/lib/model';
import { openCheckout } from '@/lib/payments';
import { savePhoto } from '@/lib/photos';
import { facts, ownPet, score } from '@/lib/pets';
import { answerCheck, askToLook, letters, makePairPromise, makePromise, savePayPage, saidPaid, takeBack, type Answer } from '@/lib/promises';
import { apply, approve, approvePayPage, cameBack, cancelPayout, checkIdentity, chooseHome, confirmAsAdopter, confirmAsRescuer, createGift, decidePayment, judge, notWithMe, playEnding, Problem, receiveGift, recordPayout, rescuerAnswers, releaseHome, turnDown, turnDownPayPage } from '@/lib/service';
import { RULES } from '@/lib/rules';
import { token } from '@/lib/tokens';
import { trouble } from '@/lib/trouble';
import { enterTrial, leaveTrial, pairOf, sayWhere } from '@/lib/trial';
import { z } from 'zod';

/** Turns expected problems into a sentence on the page and hides everything else. */
async function attempt<T>(work: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; problem: string }> {
  try {
    const value = await work();
    if (mailOn()) after(() => sendMail().catch(console.error));
    return { ok: true, value };
  } catch (e) {
    if (e instanceof Problem) return { ok: false, problem: e.message };
    console.error(e);
    return { ok: false, problem: trouble(e) };
  }
}
/** The work is already saved when the desk is told, so a failed email must not say otherwise. */
const tellDesk = (subject: string, lines: string[]) => tell(db(), 'desk', subject, lines).catch(console.error);
const uuid = (v: unknown): string => {
  const r = z.uuid().safeParse(v);
  if (!r.success) throw new Problem('This page is out of date. Reload it and try again.');
  return r.data;
};

function tags(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(text)) {
    if (/^utm_(source|medium|campaign|content|term)$/.test(k) && /^[\w .+-]{1,80}$/.test(v)) out[k] = v;
  }
  return out;
}

export async function give(_: FormState, data: FormData): Promise<FormState> {
  const form = check(giftForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => {
    await limit('gift', 20, 3600);
    const gift = await createGift({ amountSen: form.value.amount, petId: form.value.pet, donorName: form.value.name, utm: tags(form.value.utm) });
    if (gift.provider === 'test') return `/pay/${gift.token}`;
    const [pet] = form.value.pet ? await db()<{ name: string }[]>`select name from waivnest.pets where id = ${form.value.pet}` : [];
    await openCheckout({ ...gift, amountSen: form.value.amount, petName: pet?.name ?? null });
    return `/pay/${gift.token}`; // Stripe's page opens from there, in a tab of its own
  });
  if (!done.ok) return { problem: done.problem, values: { amount: String(data.get('amount') ?? ''), name: form.value.name } };
  redirect(done.value);
}

/** The built-in test checkout. It exists only while no payment key is set, and never asks for a card. */
export async function payTest(_: FormState, data: FormData): Promise<FormState> {
  const link = String(data.get('gift') ?? '');
  const done = await attempt(async () => {
    if (env.stripeKey) throw new Problem('This gift is paid through Stripe.');
    await limit('pay', 30, 3600);
    const [gift] = await db()<{ id: string; amount_sen: number }[]>`
      select id, amount_sen from waivnest.gifts where token = ${link} and provider = 'test' and status = 'pending'`;
    if (gift) await receiveGift(gift.id, { amountSen: gift.amount_sen, currency: 'myr' });
  });
  if (!done.ok) return { problem: done.problem };
  redirect(`/gift/${encodeURIComponent(link)}`);
}

export async function promise(_: FormState, data: FormData): Promise<FormState> {
  const pair = data.has('pair') ? check(pairForm, data) : null, one = pair ? null : check(promiseForm, data);
  const form = (pair ?? one)!;
  if (!form.ok) return form.state;
  const { name, contact } = form.value;
  const done = await attempt(async () => {
    await limit('promise', 6, 3600);
    const from = await visitorOrNone(), pet = one?.ok ? one.value.pet : null;
    if (mailOn() && contact.includes('@') && !(pet && (await db()`select 1 from waivnest.pets where id = ${pet} and sample`).length)) await mayAsk(contact); // example pets send no email
    return pair?.ok ? makePairPromise({ pair: pair.value.pair, name, contact, from }) : makePromise({ petId: pet ?? '', name, contact, from });
  });
  if (!done.ok) return { problem: done.problem, values: { name, contact } };
  revalidatePath('/', 'layout');
  redirect(`/promise/${done.value}`);
}

export async function promiseStep(_: FormState, data: FormData): Promise<FormState> {
  const link = String(data.get('link') ?? '');
  const done = await attempt(async () => {
    await limit('promise-step', 30, 3600);
    if (data.get('step') === 'paid') { await saidPaid(link, String(data.get('receipt') ?? '').trim()); return 'Thank you.'; }
    if (data.get('step') === 'look') { await askToLook(link); return 'We are looking into it.'; }
    await takeBack(link);
    return 'The promise is taken back.';
  });
  revalidatePath('/', 'layout');
  return done.ok ? { done: done.value } : { problem: done.problem };
}

export async function confirmPromise(_: FormState, data: FormData): Promise<FormState> {
  const done = await attempt(async () => { await limit('promise-step', 30, 3600); return answerCheck(String(data.get('check') ?? '')); });
  if (!done.ok) return { problem: done.problem };
  revalidatePath('/', 'layout');
  redirect(`/promise/${done.value}`);
}

export async function payPage(_: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const form = check(payPageForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => { await limit('pay-page', 10, 3600, user.id); await savePayPage(user.id, form.value);
    await tellDesk('A payment page to check', [`${user.name} added or changed a payment page. Check it here: ${env.siteUrl}/admin`]); });
  revalidatePath('/', 'layout');
  return done.ok ? { done: 'Saved. We check the page before donors see it.' } : { problem: done.problem, values: { name: form.value.name, url: form.value.url } };
}

export async function askToAdopt(_: FormState, data: FormData): Promise<FormState> {
  const form = check(applyForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => {
    await limit('apply', 8, 3600);
    const { pet, ...rest } = form.value;
    return apply({ petId: pet, ...rest, from: await visitorOrNone() });
  });
  if (!done.ok) return { problem: done.problem };
  redirect(`/adoption/${done.value}`);
}

export async function adopterConfirms(_: FormState, data: FormData): Promise<FormState> {
  const link = String(data.get('link') ?? ''), back = data.get('step') === 'back';
  const done = await attempt(async () => { if (back) { await notWithMe(link); return true; } return confirmAsAdopter(link, await visitorOrNone()); });
  revalidatePath('/', 'layout');
  if (done.ok && back) return { done: 'Thank you. The adoption is undone and nobody is paid.' };
  return done.ok ? { done: done.value ? 'The adoption is complete.' : 'Thank you. The rescuer confirms next.' } : { problem: done.problem };
}

export async function joinAction(_: FormState, data: FormData): Promise<FormState> {
  const form = check(joinForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => { await limit('join', 6, 3600); await limit('sign-in-account', 30, 900, form.value.email); if (mailOn()) await mayAsk(form.value.email); return join(form.value); });
  if (!done.ok) return { problem: done.problem, values: { name: form.value.name, area: form.value.area, email: form.value.email } };
  if (!done.value) redirect('/desk'); // this email and password already belong to an account
  return { done: done.value };
}

export async function signInAction(_: FormState, data: FormData): Promise<FormState> {
  const form = check(signInForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => {
    await limit('sign-in', 10, 900);
    await limit('sign-in-account', 30, 900, form.value.email);
    await signIn(form.value.email, form.value.password);
  });
  if (!done.ok) return { problem: done.problem, values: { email: form.value.email } };
  redirect('/desk');
}

export async function recoverAction(_: FormState, data: FormData): Promise<FormState> {
  const form = check(recoverForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => {
    await limit('recover', 5, 3600);
    await limit('recover-account', 5, 3600, form.value.email);
    return recover(form.value.email, form.value.code, form.value.password);
  });
  return done.ok ? { done: done.value } : { problem: done.problem, values: { email: form.value.email } };
}

/** Says the same whether or not the email has an account, and takes the same time, because the work happens afterwards. */
export async function emailLink(_: FormState, data: FormData): Promise<FormState> {
  const form = check(emailForm, data);
  if (!form.ok) return form.state;
  const { email } = form.value;
  const done = await attempt(async () => { await limit('email-link', 5, 3600); await mayAsk(email); });
  if (!done.ok) return { problem: done.problem, values: { email } };
  if (mailOn()) after(() => askForLink(email).then(sendMail).catch(console.error));
  return { done: 'If this email has an account, a link is on its way. It works for one hour. If you asked a few minutes ago, use the link from then.' };
}

export async function recoverLinkAction(_: FormState, data: FormData): Promise<FormState> {
  const form = check(newPasswordForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => { await limit('recover', 5, 3600); return recoverByLink(form.value.link, form.value.password); });
  return done.ok ? { done: done.value } : { problem: done.problem };
}

export async function emailStep(_: FormState, data: FormData): Promise<FormState> {
  const done = await attempt(async () => {
    if (data.get('step') === 'confirm') { await limit('confirm-email', 20, 3600); await confirmEmail(String(data.get('link') ?? '')); return 'Your email is confirmed. News about your pets now goes there.'; }
    const user = await requireUser();
    await limit('confirm-send', 3, 3600, user.id);
    await mayAsk(user.email);
    await sendConfirmation(user);
    return 'Sent. Look in your spam folder too.';
  });
  if (done.ok) revalidatePath('/desk');
  return done.ok ? { done: done.value } : { problem: done.problem };
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect('/');
}

export async function savePet(_: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const form = check(petForm, data);
  const files = data.getAll('pictures').filter((f): f is File => f instanceof File && f.size > 0);
  const id = String(data.get('id') ?? '');
  const extra: Record<string, string> = {};
  if (form.ok ? form.value.years + form.value.months === 0 : Number(data.get('years')) === 0 && Number(data.get('months')) === 0) extra.months = 'Enter at least 1 month.';
  if (!id && !files.length) extra.pictures = 'Add a photo of the pet.';
  if (files.length > RULES.maxPhotos) extra.pictures = `Choose up to ${RULES.maxPhotos} photos.`;
  if (!form.ok) return { ...form.state, errors: { ...form.state.errors, ...extra } };
  if (Object.keys(extra).length) return { errors: extra, values: Object.fromEntries([...data.entries()].filter((e): e is [string, string] => typeof e[1] === 'string')) };
  const v = form.value;
  const done = await attempt(async () => {
    await limit('pet', 20, 3600, user.id);
    const old = id ? await ownPet(user.id, uuid(id)) : null;
    const trial = old && await pairOf(old.id);
    if (trial && (trial.status === 'open' || trial.status === 'sealed' || (trial.status === 'drawn' && trial.closes_at! > new Date()))) throw new Problem('This listing cannot be changed while the pet is in the trial, so that the comparison stays fair.');
    if (id && (!old || old.status !== 'listed' || old.cover_sen || old.promise_until)) throw new Problem('This listing cannot be changed while its fee is covered or a home is chosen.');
    const photos = old && !files.length ? old.photo_ids : [];
    for (const f of files) photos.push(await savePhoto(f, user.id));
    const row = {
      name: v.name, species: v.species, age_months: v.years * 12 + v.months, sex: v.sex, size: v.size, coat: v.coat, mixed: v.mixed, health: v.health,
      vaccinated: v.vaccinated, dewormed: v.dewormed, sterilised: v.sterilised, fee_sen: v.fee, photo_count: photos.length, story: v.story,
      area: v.area ?? user.area, photo_ids: photos, photo_alt: `${v.name}, a ${v.coat}-haired ${v.species}`,
    };
    const s = score(row);
    const { modelVersion } = await import('@/lib/model').then((m) => ({ modelVersion: m.model.version }));
    const scored = { ...row, p30: s.home30, p30_covered: s.covered, p100: s.wait100, model_version: modelVersion };
    if (old) {
      // A changed listing is checked again before it is shown to everyone.
      await db()`update waivnest.pets set ${db()({ ...scored, review: 'waiting' })} where id = ${old.id} and owner_id = ${user.id}`;
      return old.id;
    }
    const code = letters(6);
    const slug = `${v.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet'}-${token(4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
    const [pet] = await db()<{ id: string }[]>`insert into waivnest.pets ${db()({ ...scored, code, slug, owner_id: user.id })} returning id`;
    await tellDesk('A listing to check', [`${user.name} listed ${v.name}. Check it here: ${env.siteUrl}/admin`]);
    return pet!.id;
  });
  if (!done.ok) return { problem: done.problem };
  redirect(`/desk/${done.value}?saved=1`);
}

export async function deskAction(_: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const step = String(data.get('step'));
  const done = await attempt(async () => {
    const id = uuid(data.get('id'));
    if (step === 'choose') { await chooseHome(user.id, id); return 'Home chosen. Confirm here once the pet has gone home.'; }
    if (step === 'release') { await releaseHome(user.id, id); return 'The pet is back on the list.'; }
    if (step === 'confirm') return (await confirmAsRescuer(user.id, id, await visitorOrNone())) ? 'The adoption is complete.' : 'Confirmed. The adopter confirms next, from their own link.';
    if (step === 'returned') { await cameBack(user.id, id); return 'The pet is back on the list, and nobody owes anything.'; }
    if (step === 'trial-join') { await enterTrial(user.id, id, uuid(data.get('with'))); return 'The two pets are in the trial. Share their link with donors.'; }
    if (step === 'trial-leave') { await leaveTrial(user.id, id); return 'The pair has left the trial.'; }
    if (step === 'trial-home' || step === 'trial-gone') { await sayWhere(user.id, id, step === 'trial-home' ? 'home' : 'gone'); return 'off-list'; }
    if (step === 'trial-waiting') return sayWhere(user.id, id, 'waiting');
    if (step === 'withdraw') {
      const trial = await pairOf(id);
      if (trial && (trial.status === 'sealed' || (trial.status === 'drawn' && !(trial.first_pet === id ? trial.first_said : trial.second_said)))) throw new Problem('This pet is in the trial. Say above where it is, so that it is counted.');
      const [row] = await db()`update waivnest.pets p set status = 'withdrawn' where id = ${id} and owner_id = ${user.id} and status = 'listed'
        and not exists (select 1 from waivnest.covers c where c.pet_id = p.id and c.status = 'open') and not exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status = 'open') returning id`;
      if (!row) throw new Problem('A pet whose fee is covered, or with a chosen home, cannot be removed yet.');
      return `removed=${id}`;
    }
    if (step === 'restore') { // the undo of a removal, back to exactly what it was
      const trial = await pairOf(id);
      if (trial && ['home', 'gone'].includes(trial.first_pet === id ? trial.first_said : trial.second_said)) throw new Problem('You told the trial that this pet is off the list, and that cannot be changed. If it needs a home, list it as a new pet.');
      const [row] = await db()`update waivnest.pets set status = 'listed' where id = ${id} and owner_id = ${user.id} and status = 'withdrawn' returning id`;
      if (!row) throw new Problem('This listing is not removed any more.');
      return 'restored';
    }
    if (step === 'received' || step === 'not-received' || step === 'decline') return rescuerAnswers(user.id, id, step satisfies Answer);
    throw new Problem('That step is not available.');
  });
  if (done.ok && done.value.startsWith('removed=')) redirect(`/desk?${done.value}`);
  if (done.ok && (done.value === 'restored' || done.value === 'off-list')) redirect('/desk');
  revalidatePath('/', 'layout');
  return done.ok ? { done: done.value } : { problem: done.problem };
}

export async function adminAction(_: FormState, data: FormData): Promise<FormState> {
  const desk = await requireAdmin();
  const step = String(data.get('step'));
  const proof = step === 'pay-page' || step === 'identity' ? check(proofForm, data) : null;
  if (proof && !proof.ok) return { problem: Object.values(proof.state.errors!)[0] };
  const done = await attempt(async () => {
    const id = uuid(data.get('id'));
    if (step === 'identity') { await checkIdentity(id, { by: desk.id, ...proof!.value }); return 'Written down. This rescuer can now be paid by the fund.'; }
    if (step === 'real' || step === 'false') { await judge(id, step === 'real', desk.id); return step === 'real' ? 'The money can move once the wait is over.' : 'The adoption is undone and nobody is paid.'; }
    if (step === 'arrived' || step === 'not-arrived') return decidePayment(id, step === 'arrived' ? 'paid' : 'unpaid');
    if (step === 'approve') { await approve(id); return 'Listing approved.'; }
    if (step === 'reject') { await turnDown(id); return 'Listing turned down.'; }
    if (step === 'pay') {
      const reference = String(data.get('reference') ?? '').trim();
      if (!/^[\w ./-]{3,60}$/.test(reference)) throw new Problem('Enter the bank reference for this transfer, 3 to 60 characters.');
      await recordPayout(id, reference);
      return 'Payout recorded in the ledger.';
    }
    if (step === 'cancel') { await cancelPayout(id); return 'Payout cancelled and the pet is listed again.'; }
    if (step === 'pay-page') { await approvePayPage(id, { url: String(data.get('url') ?? ''), name: String(data.get('name') ?? '') }, { by: desk.id, ...proof!.value }); return 'Donors can now pay this rescuer directly.'; }
    if (step === 'no-pay-page') { await turnDownPayPage(id); return 'Payment page taken down.'; }
    if (step === 'answered' || step === 'unanswered') { await db()`update waivnest.messages set handled = ${step === 'answered'} where id = ${id}`; return step === 'answered' ? 'Marked as answered.' : 'Back in the list.'; }
    throw new Problem('That step is not available.');
  });
  revalidatePath('/', 'layout');
  return done.ok ? { done: done.value } : { problem: done.problem };
}

export async function playAction(_: FormState, data: FormData): Promise<FormState> {
  const done = await attempt(async () => {
    await limit('play', 30, 3600);
    await playEnding(uuid(data.get('pet')), data.get('ending') === 'expired' ? 'expired' : 'adopted');
  });
  revalidatePath('/', 'layout');
  return done.ok ? { done: data.get('ending') === 'expired' ? 'Thirty days passed with no adoption.' : 'The pet was adopted.' } : { problem: done.problem };
}

export async function sendMessage(_: FormState, data: FormData): Promise<FormState> {
  const form = check(messageForm, data);
  if (!form.ok) return form.state;
  const done = await attempt(async () => {
    await limit('message', 5, 3600);
    await db()`insert into waivnest.messages ${db()(form.value)}`;
    await tellDesk('A message on Waivnest', [`Somebody wrote through the Help page. Read it here: ${env.siteUrl}/admin`]);
  });
  return done.ok ? { done: 'Your message has been saved for the fund team.' } : { problem: done.problem };
}

export interface Estimate extends FormState { home30?: number; wait100?: number; changes?: Change[]; summary?: string; note?: string }

export async function estimate(_: Estimate, data: FormData): Promise<Estimate> {
  const form = check(petForm.omit({ area: true }).extend({ name: z.string().optional(), words: z.coerce.number({ error: 'Enter a number of words.' }).int().min(0, 'Enter 0 or more.').max(2000, 'Enter 2,000 or fewer.') }), data);
  const values = Object.fromEntries([...data.entries()].filter((e): e is [string, string] => typeof e[1] === 'string'));
  if (!form.ok) return { ...form.state, values };
  const v = form.value;
  const pet = facts({ species: v.species, age_months: Math.max(1, v.years * 12 + v.months), sex: v.sex, size: v.size, coat: v.coat, mixed: v.mixed, health: v.health,
    vaccinated: v.vaccinated, dewormed: v.dewormed, sterilised: v.sterilised, fee_sen: v.fee, photo_count: v.photos, story: '' });
  pet.storyLength = v.words * 5;
  const { outlook } = await import('@/lib/model');
  const o = outlook(pet);
  return { home30: o.home30, wait100: o.wait100, changes: improvements(pet), note: patterns, summary: `${percent(o.home30)} chance of a home within 30 days`, values };
}
