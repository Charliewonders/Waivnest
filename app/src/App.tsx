import { useEffect, useMemo, useState } from 'react';
import Header, { type View } from './components/Header';
import Hero from './components/Hero';
import ListingCard from './components/ListingCard';
import PortfolioPanel from './components/PortfolioPanel';
import PredictorForm from './components/PredictorForm';
import LedgerTable from './components/LedgerTable';
import ReceiptCard from './components/ReceiptCard';
import ProofSection from './components/ProofSection';
import ClaimsSection from './components/ClaimsSection';
import Footer from './components/Footer';
import { LISTINGS } from './data/listings';
import { FEE_CAP_MYR, ISSUANCE_RATE, MIN_GIFT_MYR } from './domain/config';
import { formatMYR, shortName } from './domain/format';
import { predictLongStay } from './domain/model';
import {
  advanceDays, applyGift, completeAdoption, createInitialFund, previewGift,
} from './domain/lifecycle';
import type { FundState, ListingInput, Receipt } from './domain/types';
type Prediction = ReturnType<typeof predictLongStay>;
const VIEWS: View[] = ['home', 'animals', 'cover', 'ledger', 'proof', 'claims'];
const scored = LISTINGS.map((l) => ({ ...l, pLongStay: predictLongStay(l).pLongStay }))
  .sort((a, b) => b.pLongStay - a.pLongStay || a.id.localeCompare(b.id));
const byId = (id?: string) => LISTINGS.find((l) => l.id === id);
export default function App() {
  const [view, setViewState] = useState<View>(() => {
    const h = window.location.hash.replace('#', '') as View;
    return VIEWS.includes(h) ? h : 'home';
  });
  const setView = (v: View) => { setViewState(v); window.location.hash = v; window.scrollTo(0, 0); };
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '') as View;
      if (VIEWS.includes(h)) setViewState(h);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [fund, setFund] = useState<FundState>(() => createInitialFund(LISTINGS));
  const [budget, setBudget] = useState(150);
  const [preferredId, setPreferredId] = useState<string | undefined>(undefined);
  const [coverFees, setCoverFees] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  // Preview and confirmation run the same allocation code path.
  const plan = useMemo(
    () => previewGift(fund, LISTINGS, budget, preferredId),
    [fund, budget, preferredId],
  );
  const issued = fund.waivers.filter((w) => w.status === 'issued');
  const statusFor = (id: string) => {
    const w = fund.waivers.find((x) => x.listingId === id && x.status === 'issued');
    return w ? `Fee covered until day ${w.expiryDay} (sandbox)` : undefined;
  };
  const coverAnimal = (id: string) => {
    const listing = byId(id);
    setPreferredId(id);
    setError('');
    if (listing) {
      const waiver = Math.min(listing.feeMYR, FEE_CAP_MYR);
      const needed = Math.ceil(waiver / ISSUANCE_RATE);
      if (Math.floor(budget * ISSUANCE_RATE) < waiver) setBudget(needed);
    }
    setView('cover');
  };
  const confirmGift = () => {
    if (budget < MIN_GIFT_MYR) {
      setError(`Minimum gift is ${formatMYR(MIN_GIFT_MYR)}. Smaller gifts cannot join the pool yet.`);
      return;
    }
    const r = applyGift(fund, LISTINGS, budget, 'You (sandbox donor)', preferredId);
    setFund(r.state);
    setError('');
    setReceipt(null);
    const parts: string[] = [];
    if (r.plan.selected.length > 0)
      parts.push(`Waiver issued for ${r.plan.selected.map((s) => shortName(s.listing.name)).join(', ')}`);
    if (r.plan.earmarkIssued)
      parts.push(`held money reached the fee for ${shortName(r.plan.earmarkIssued.listing.name)} and a waiver issued`);
    if (r.plan.poolIssued.length > 0)
      parts.push(`the pool issued cover for ${r.plan.poolIssued.map((s) => shortName(s.listing.name)).join(', ')}`);
    if (r.plan.pooledMYR > 0) parts.push(`${formatMYR(r.plan.pooledMYR)} joined the pool`);
    if (r.plan.earmarkedMYR > 0 && !r.plan.earmarkIssued)
      parts.push(`${formatMYR(r.plan.earmarkedMYR)} is held toward ${byId(preferredId) ? shortName(byId(preferredId)!.name) : 'the chosen animal'}`);
    setNotice(`Sandbox gift confirmed. ${parts.join('. ')}. See the ledger.`);
    setView('ledger');
  };
  const adopt = (waiverId: string) => {
    const r = completeAdoption(fund, LISTINGS, waiverId);
    setFund(r.state);
    setReceipt(r.receipt);
    setNotice(r.receipt
      ? `Adoption completed in the sandbox. The payout is held until day ${r.receipt.payoutDueDay}, then released to the rescuer.`
      : '');
  };
  const expire = () => {
    setFund(advanceDays(fund, LISTINGS, 31));
    setReceipt(null);
    setNotice('Advanced 31 demo days. Held payouts due by now were released. Expired waivers rolled to the next animals.');
    setView('ledger');
  };
  const reset = () => {
    setFund(createInitialFund(LISTINGS));
    setReceipt(null);
    setPreferredId(undefined);
    setNotice('Demo reset to its seeded sandbox history.');
  };
  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <Header view={view} onNavigate={(v) => { setNotice(''); setView(v); }} />
      <main id="main">
        {notice && <p className="notice" role="status">{notice}</p>}
        {view === 'home' && (<>
          <Hero listing={scored[0]} statusLabel={statusFor(scored[0].id)}
            onCoverFees={coverAnimal} onBrowse={() => setView('animals')} />
          <section className="section" aria-labelledby="next-entries">
            <p className="label">Ranked by the demo model, longest wait first</p>
            <h2 id="next-entries">Next entries in the book</h2>
            <p className="lede">
              Synthetic demo listings. Donor money follows this ranking as
              far as each gift reaches, not the cutest photo.
            </p>
            <ul className="entry-rows">
              {scored.slice(1, 4).map((l) => (
                <ListingCard key={l.id} listing={l} statusLabel={statusFor(l.id)} onCover={coverAnimal} />))}
            </ul>
            <button type="button" className="link-button" onClick={() => setView('animals')}>
              Read all ten entries
            </button>
          </section>
          <PredictorForm result={prediction}
            onPredict={(input: ListingInput) => setPrediction(predictLongStay(input))} />
        </>)}
        {view === 'animals' && (
          <section className="section" aria-labelledby="animals-h">
            <p className="label">Synthetic demo listings, ranked longest wait first</p>
            <h2 id="animals-h">The book of waiting animals</h2>
            <p className="lede">
              Invented listings for the sandbox. Nothing here was scraped from
              PetFinder.my. Order is the demo model ranking, and the ledger
              shows which entries already have cover.
            </p>
            <ListingCard listing={scored[0]} variant="large"
              statusLabel={statusFor(scored[0].id)} onCover={coverAnimal} />
            <ul className="entry-rows">
              {scored.slice(1).map((l) => (
                <ListingCard key={l.id} listing={l} statusLabel={statusFor(l.id)} onCover={coverAnimal} />))}
            </ul>
          </section>)}
        {view === 'cover' && (
          <section className="section" aria-labelledby="cover-h">
            <p className="label">Cover fees</p>
            <h2 id="cover-h">Hold money against a fee</h2>
            <PortfolioPanel budget={budget} setBudget={setBudget} plan={plan}
              preferredName={byId(preferredId) ? shortName(byId(preferredId)!.name) : undefined}
              onClearPreferred={() => setPreferredId(undefined)}
              onConfirm={confirmGift} error={error}
              coverFees={coverFees} setCoverFees={setCoverFees} />
          </section>)}
        {view === 'ledger' && (
          <section className="section" aria-labelledby="ledger-h">
            <p className="label">Public ledger, sandbox</p>
            <h2 id="ledger-h">Every outcome, written down</h2>
            <p className="lede">
              Redeemed and expired waivers appear in the same table. Today is
              day {fund.day} of the demo. The pool holds {formatMYR(fund.poolMYR)}.
            </p>
            {receipt && byId(receipt.listingId) && (
              <ReceiptCard receipt={receipt} listing={byId(receipt.listingId)!}
                nextListing={byId(receipt.nextListingId)} />)}
            <h3>Demo controls</h3>
            <p className="small muted">
              These buttons move the sandbox clock and complete adoptions so the
              ledger can be inspected. They are demo controls, not donor actions.
            </p>
            <div className="actions">
              {issued.map((w) => (
                <button key={w.id} type="button" className="btn" onClick={() => adopt(w.id)}>
                  Simulate adoption: {shortName(byId(w.listingId)?.name ?? w.listingId)}
                </button>))}
              <button type="button" className="btn btn-secondary" onClick={expire}>
                Advance 31 days
              </button>
              <button type="button" className="btn btn-secondary" onClick={reset}>
                Reset demo
              </button>
            </div>
            <LedgerTable entries={fund.ledger} listings={LISTINGS} waivers={fund.waivers} />
          </section>)}
        {view === 'proof' && <ProofSection />}
        {view === 'claims' && <ClaimsSection />}
      </main>
      <Footer />
    </div>
  );
}
