import type { Metadata } from 'next';
import Link from 'next/link';
import { signOutAction } from '@/app/actions';
import { requireUser } from '@/lib/auth';
import { rm } from '@/lib/money';
import { ownPets, type Pet } from '@/lib/pets';

export const metadata: Metadata = { title: 'Your pets', robots: { index: false } };

const state = (p: Pet & { requests: number }): string =>
  p.status === 'adopted' ? 'Adopted' : p.status === 'chosen' ? 'Home chosen, waiting for both to confirm'
  : p.requests ? `${p.requests} new ${p.requests === 1 ? 'request' : 'requests'}` : p.review === 'waiting' ? 'Being checked' : p.review === 'rejected' ? 'Not approved, write to us' : 'Listed';

export default async function Desk() {
  const user = await requireUser();
  const pets = await ownPets(user.id);
  return (
    <div className="page wrap stack-l">
      <header className="split"><h1 className="calm">Your pets</h1>
        <div className="actions">{user.role === 'admin' && <Link className="button plain compact" href="/admin">Fund desk</Link>}<Link className="button plain compact" href="/desk/payment">Payment page</Link><Link className="button compact" href="/desk/new">List a pet</Link></div></header>
      {pets.length ? (
        <div className="rows">{pets.map((p) => (
          <Link className="row" key={p.id} href={`/desk/${p.id}`}><span><span className="strong">{p.name}</span><br /><span className="muted small">{state(p)}</span></span>
            <span className="end">{p.promise_until ? `${rm(p.fee_sen)} promised` : p.cover_sen ? `${rm(p.cover_sen)} covered` : p.fee_sen ? rm(p.fee_sen) : 'No fee'}</span></Link>))}</div>
      ) : <p className="empty">You have not listed a pet yet. <Link href="/desk/new">List your first one</Link>.</p>}
      <form action={signOutAction} className="split"><p className="muted">Signed in as {user.email}</p><button className="button plain compact" type="submit">Sign out</button></form>
    </div>
  );
}
