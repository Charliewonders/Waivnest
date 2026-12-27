import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { deskAction, emailStep, signOutAction } from '@/app/actions';
import { Form } from '@/components/Form';
import { Icon } from '@/components/Icon';
import { DeskTrial } from '@/components/Trial';
import { requireUser } from '@/lib/auth';
import { mailOn } from '@/lib/mail';
import { rm } from '@/lib/money';
import { ownPet, ownPets, type Pet } from '@/lib/pets';
import { freshen } from '@/lib/service';
import { matches, ownPairs, runDraws } from '@/lib/trial';

export const metadata: Metadata = { title: 'Your pets', robots: { index: false } };

const state = (p: Pet & { requests: number }): string =>
  p.status === 'adopted' ? 'Adopted' : p.status === 'chosen' ? 'Home chosen, waiting for both to confirm'
  : p.requests ? `${p.requests} new ${p.requests === 1 ? 'request' : 'requests'}` : p.review === 'waiting' ? 'Being checked' : p.review === 'rejected' ? 'Not approved, write to us' : 'Listed';

export default async function Desk({ searchParams }: PageProps<'/desk'>) {
  const user = await requireUser();
  await runDraws().catch(console.error);
  await freshen().catch(console.error);
  const [pets, pairs, free] = await Promise.all([ownPets(user.id), ownPairs(user.id), matches(user.id)]);
  const gone = z.uuid().safeParse((await searchParams).removed);
  const removed = gone.success ? await ownPet(user.id, gone.data) : null;
  return (
    <div className="page wrap stack-l">
      <header className="split"><h1 className="calm">Your pets</h1>
        <div className="actions">{user.role === 'admin' && <Link className="button plain compact" href="/admin">Fund desk</Link>}<Link className="button plain compact" href="/desk/payment">Payment page</Link><Link className="button compact" href="/desk/new">List a pet</Link></div></header>
      {removed?.status === 'withdrawn' && <div className="message" role="status"><Icon name="check" /><span>{removed.name}’s listing is removed.</span>
        <Form action={deskAction} submit="Undo" bare className=""><input type="hidden" name="step" value="restore" /><input type="hidden" name="id" value={removed.id} /></Form></div>}
      {mailOn() && !user.email_checked_at && <section className="panel stack"><h2 className="name">Confirm your email</h2><p>We sent a link to {user.email}. Open it, and we write to you when somebody asks for a pet or promises a fee.</p>
        <Form action={emailStep} submit="Send the link again" compact plain className=""><input type="hidden" name="step" value="send" /></Form></section>}
      {pets.length ? (
        <div className="rows">{pets.map((p) => (
          <Link className="row" key={p.id} href={`/desk/${p.id}`}><span><span className="strong">{p.name}</span><br /><span className="muted small">{state(p)}</span></span>
            <span className="end">{p.promise_until ? `${rm(p.promise_sen!)} promised` : p.cover_sen ? `${rm(p.cover_sen)} covered` : p.fee_sen ? rm(p.fee_sen) : 'No fee'}</span></Link>))}</div>
      ) : <p className="empty">You have not listed a pet yet. <Link href="/desk/new">List your first one</Link>.<br /><span className="small">Looking for pets you listed before? You may have joined twice. Sign out, then use your earlier password.</span></p>}
      {pets.length > 1 && <DeskTrial pairs={pairs} free={free} />}
      <form action={signOutAction} className="split"><p className="muted">Signed in as {user.email}</p><button className="button plain compact" type="submit">Sign out</button></form>
    </div>
  );
}
