'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { askToAdopt, emailLink, emailStep, estimate, give, joinAction, payPage, promise, recoverAction, recoverLinkAction, savePet, sendMessage, signInAction, type Estimate } from '@/app/actions';
import type { FormState } from '@/lib/checks';
import { boxed, parseRinggit, rm } from '@/lib/money';
import { percent } from '@/lib/percent';
import { RULES } from '@/lib/rules';
import { Choices, CopyButton, Field, FieldError, Form, Password, Right, Submit, Tick, usePatience } from './Form';
import { TagField } from './Shell';

export function ApplyForm({ petId }: { petId: string }) {
  return (
    <Form action={askToAdopt} submit="Send my request" rules="apply">
      {(s) => (
        <>
          <input type="hidden" name="pet" value={petId} />
          <Field name="name" label="Your name" state={s} autoComplete="name" />
          <Field name="contact" label="Phone or email" hint="The rescuer writes to you here. It is never public." state={s} autoComplete="tel" />
          <Choices name="home" label="Your home" state={s} options={[['house', 'House'], ['flat', 'Flat'], ['other', 'Other']]} />
          <Field name="message" label="Anything the rescuer should know" hint="Other pets, children, time at home. You can leave this empty." state={s} rows={4} maxLength={1000} />
        </>
      )}
    </Form>
  );
}

export function GiveForm({ pet, submit }: { pet: { id: string; name: string; feeSen: number; givenSen: number } | null; submit: string }) {
  const rest = pet ? (pet.feeSen - pet.givenSen) / 100 : 0;
  const amounts = [...new Set([...(pet ? [rest] : []), 50, 150, 300])].slice(0, 4);
  return (
    <Form action={give} submit={submit} icon="arrow" rules="gift">
      {(s) => (
        <>
          <Amount amounts={amounts} start={pet ? rest : 150} state={s} pet={pet && { name: pet.name, rest, part: pet.givenSen > 0 }} />
          <Field name="name" label="Name for the receipt" hint="You can leave this empty." state={s} autoComplete="name" maxLength={60} />
          <input type="hidden" name="pet" value={pet?.id ?? ''} />
          <TagField />
        </>
      )}
    </Form>
  );
}

export function PromiseForm({ petId, pair, submit }: { petId?: string; pair?: string; submit: string }) {
  return (
    <Form action={promise} submit={submit} rules="promise">
      {(s) => (
        <>
          {pair ? <input type="hidden" name="pair" value={pair} /> : <input type="hidden" name="pet" value={petId} />}
          <Field name="name" label="Your name" state={s} autoComplete="name" maxLength={80} />
          <Field name="contact" label="WhatsApp number or email" hint="The rescuer writes to you here. It is never public. For a number from outside Malaysia, add the country code." state={s} />
        </>
      )}
    </Form>
  );
}

export function PayPageForm({ name, url }: { name: string; url: string }) {
  return (
    <Form action={payPage} submit="Save payment page" rules="payPage">
      {(s) => (
        <>
          <Field name="url" label="Address of your payment page" hint="Your own donation page, or a payment link from your own account." state={s} value={url} />
          <Field name="name" label="Name the donor will see there" hint="As it is registered with your bank or payment company." state={s} value={name} maxLength={100} />
        </>
      )}
    </Form>
  );
}

function Amount({ amounts, start, state, pet }: { amounts: number[]; start: number; state: FormState; pet: { name: string; rest: number; part: boolean } | null }) {
  const [value, setValue] = useState(state.values?.amount ?? String(start));
  const error = state.errors?.amount;
  return (
    <fieldset className="control">
      <legend className="label">Amount</legend>
      <div className="choices" style={{ marginBottom: 16 }}>
        {amounts.map((a, i) => (
          <label className="choice" key={a}>
            <input type="radio" name="quick" value={a} checked={Number(value) === a} onChange={() => setValue(String(a))} />
            <span>{rm(a * 100)}{pet && i === 0 ? (pet.part ? ', the rest of the fee' : ', the full fee') : ''}</span>
          </label>
        ))}
      </div>
      <label htmlFor="amount">Or enter an amount in ringgit<Right state={state} name="amount" /></label>
      <input id="amount" name="amount" className="input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} onBlur={() => { const sen = parseRinggit(value); if (sen !== null) setValue(boxed(sen)); }} aria-invalid={error ? true : undefined} aria-describedby={error ? 'amount-e' : undefined} autoComplete="off" />
      {pet && Number(value) > 0 && Number(value) < pet.rest && <p className="small" style={{ marginTop: 8 }}>This is part of the fee. It is kept for {pet.name} for 30 days while others give the rest. After that it covers another pet.</p>}
      {error && <FieldError id="amount-e">{error}</FieldError>}
    </fieldset>
  );
}

function SaveCode({ code, title }: { code: string; title: string }) {
  return (
    <div className="stack" role="status">
      <h2>{title}</h2>
      <p className="lead">Save this recovery code. You need it if you forget your password, and it is shown once.</p>
      <p className="panel big" style={{ overflowWrap: 'anywhere' }}>{code}</p>
      <div className="actions"><CopyButton text={code} label="Copy code" /><Link className="button compact" href="/desk">Go to your pets</Link></div>
    </div>
  );
}

export const JoinForm = () => (
  <Form action={joinAction} submit="Create account" rules="join" onDone={(s) => <SaveCode code={s.done!} title="Your account is ready" />}>
    {(s) => (
      <>
        <Field name="name" label="Your name or shelter" hint="Shown on your listings." state={s} autoComplete="organization" />
        <Field name="area" label="Town or state" state={s} autoComplete="address-level2" />
        <Field name="email" label="Email" type="email" state={s} autoComplete="email" />
        <Password name="password" label="Password" hint="At least 10 characters." state={s} autoComplete="new-password" />
      </>
    )}
  </Form>
);

export const SignInForm = () => (
  <Form action={signInAction} submit="Sign in" rules="signIn">
    {(s) => (
      <>
        <Field name="email" label="Email" type="email" state={s} autoComplete="email" />
        <Password name="password" label="Password" state={s} autoComplete="current-password" />
      </>
    )}
  </Form>
);

export const RecoverForm = () => (
  <Form action={recoverAction} submit="Set new password" rules="recover" onDone={(s) => <SaveCode code={s.done!} title="Your password is changed" />}>
    {(s) => (
      <>
        <Field name="email" label="Email" type="email" state={s} autoComplete="email" />
        <Field name="code" label="Recovery code" hint="The code you saved when you joined." state={s} autoComplete="off" />
        <Password name="password" label="New password" hint="At least 10 characters." state={s} autoComplete="new-password" />
      </>
    )}
  </Form>
);

export const EmailLinkForm = () => (
  <Form action={emailLink} submit="Email me a link" once rules="email">
    {(s) => <Field name="email" label="Email" type="email" state={s} autoComplete="email" />}
  </Form>
);

/**
 * The pages behind an emailed link. A link stops working the moment it is used, and the page is drawn
 * again right then, so what the link was good for is remembered from the first look. Otherwise the new
 * recovery code would vanish before anybody could save it.
 */
export function EmailedLink({ link, works, kind }: { link: string; works: boolean; kind: 'email' | 'password' }) {
  const [good] = useState(works);
  if (!good) return (
    <>
      <h1 className="calm">This link no longer works</h1>
      <p className="lead">It has been used or is too old. {kind === 'email' ? 'You can ask for a new one on your desk.' : <Link href="/recover">Ask for a new one</Link>}</p>
    </>
  );
  if (kind === 'email') return (
    <>
      <h1 className="calm">Confirm your email</h1>
      <Form action={emailStep} submit="Confirm my email" once><input type="hidden" name="link" value={link} /><input type="hidden" name="step" value="confirm" /></Form>
    </>
  );
  return (
    <>
      <h1 className="calm">Set a new password</h1>
      <Form action={recoverLinkAction} submit="Set new password" rules="newPassword" onDone={(s) => <SaveCode code={s.done!} title="Your password is changed" />}>
        {(s) => (
          <>
            <input type="hidden" name="link" value={link} />
            <Password name="password" label="New password" hint="At least 10 characters." state={s} autoComplete="new-password" />
          </>
        )}
      </Form>
    </>
  );
}

/** What a person at the fund desk writes down before a rescuer can be paid. */
export function ProofFields() {
  const nothing = {};
  return (
    <>
      <Field name="proof" label="What shows who they are" state={nothing} required options={[['', 'Choose one'], ['registry', 'A public register'], ['website', 'Their official website'], ['call', 'A document shown on a video call']]} />
      <Field name="lookedAt" label="What you looked at" hint="The page or the kind of document. Leave out ID and account numbers." state={nothing} required minLength={3} maxLength={300} />
      <Field name="reached" label="How you reached them" hint="Use a contact that you found yourself, not one from this account." state={nothing} required minLength={3} maxLength={300} />
    </>
  );
}

export const ReceiptField = () => <Field name="receipt" label="Number on your receipt" hint="From the payment page, your bank or the confirmation email." state={{}} required minLength={4} maxLength={60} autoComplete="off" />;

export const MessageForm = () => (
  <Form action={sendMessage} submit="Send message" once rules="message">
    {(s) => (
      <>
        <Field name="name" label="Your name" state={s} autoComplete="name" />
        <Field name="contact" label="Phone or email" state={s} autoComplete="email" />
        <Field name="body" label="Message" state={s} rows={5} maxLength={2000} />
      </>
    )}
  </Form>
);

type Known = Record<string, string | number | boolean | undefined>;

/** The facts the model uses. Shared by the listing form and the estimate page. */
function PetFacts({ s, v = {} }: { s: FormState; v?: Known }) {
  const str = (k: string) => (v[k] === undefined ? undefined : String(v[k]));
  return (
    <>
      <Choices name="species" label="Kind" state={s} value={str('species')} options={[['dog', 'Dog', 'dog'], ['cat', 'Cat', 'cat']]} />
      <div className="form-row">
        <Field name="years" label="Age in years" state={s} value={str('years') ?? '0'} inputMode="numeric" />
        <Field name="months" label="And months" state={s} value={str('months') ?? '0'} inputMode="numeric" />
      </div>
      <Choices name="sex" label="Sex" state={s} value={str('sex')} options={[['female', 'Female'], ['male', 'Male']]} />
      <Choices name="size" label="Size when grown" state={s} value={str('size')} options={[['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]} />
      <Choices name="coat" label="Coat" state={s} value={str('coat')} options={[['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']]} />
      <Choices name="health" label="Health" state={s} value={str('health')} options={[['healthy', 'Healthy'], ['minor', 'Minor issue'], ['serious', 'Serious issue']]} />
      <fieldset className="control">
        <legend className="label">Tick what is true</legend>
        <Tick name="mixed" label="Mixed breed" state={s} value={v.mixed === undefined ? true : !!v.mixed} />
        <Tick name="vaccinated" label="Vaccinated" state={s} value={!!v.vaccinated} />
        <Tick name="dewormed" label="Dewormed" state={s} value={!!v.dewormed} />
        <Tick name="sterilised" label="Neutered" state={s} value={!!v.sterilised} />
      </fieldset>
      <Field name="fee" label="Adoption fee in ringgit" hint="Enter 0 for no fee." state={s} value={str('fee')} inputMode="decimal" />
    </>
  );
}

/** Phone photos are large. Making them smaller here keeps the upload quick on a slow connection. */
async function shrink(file: File): Promise<File> {
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
    if (scale === 1 && file.size < 600_000) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return small ? new File([small], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file; // the server says what is wrong with it
  }
}

function Pictures({ state, known, onBusy }: { state: FormState; known: boolean; onBusy: (busy: boolean) => void }) {
  const [shown, setShown] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const pick = async (box: HTMLInputElement) => {
    const chosen = [...(box.files ?? [])];
    setProblem('');
    if (chosen.length > RULES.maxPhotos) { box.value = ''; setShown([]); setProblem(`Choose up to ${RULES.maxPhotos} photos.`); return; }
    onBusy(true);
    const small = await Promise.all(chosen.map(shrink));
    if (small.reduce((sum, f) => sum + f.size, 0) > 3_800_000) { box.value = ''; setShown([]); setProblem('These photos are too large. Choose fewer or smaller ones.'); onBusy(false); return; }
    const list = new DataTransfer();
    small.forEach((f) => list.items.add(f));
    box.files = list.files;
    setShown(small.map((f) => URL.createObjectURL(f)));
    onBusy(false);
  };
  return (
    <div onChange={(e) => void pick(e.target as HTMLInputElement)}>
      <Field name="pictures" label="Photos" multiple hint={`${known ? 'Choose files only to replace the current ones. ' : ''}Up to ${RULES.maxPhotos}, as JPG, PNG or WebP. The first is shown in the list.`} type="file" accept="image/jpeg,image/png,image/webp" state={problem ? { errors: { pictures: problem } } : state} />
      {shown.length > 0 && <div className="thumbs">{shown.map((u, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={u} src={u} alt={`Photo ${i + 1} you chose`} onError={() => setShown((all) => all.filter((x) => x !== u))} style={{ aspectRatio: 1, borderRadius: 12 }} />
      ))}</div>}
    </div>
  );
}

export function PetForm({ known, area }: { known?: Known; area?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Form action={savePet} submit={known ? 'Save changes' : 'List this pet'} wait={busy} rules="pet">
      {(s) => (
        <>
          {known && <input type="hidden" name="id" value={String(known.id)} />}
          <Field name="name" label="Pet’s name" state={s} value={known?.name as string} maxLength={40} />
          <Pictures state={s} known={!!known} onBusy={setBusy} />
          <PetFacts s={s} v={known} />
          <Field name="area" label="Town or state" state={s} value={(known?.area as string) ?? area} />
          <Field name="story" label="About this pet" hint="Temper, habits, how it came to you. About 80 words works well." state={s} value={known?.story as string} rows={6} maxLength={2000} />
        </>
      )}
    </Form>
  );
}

export function EstimateForm() {
  const [state, run] = useActionState<Estimate, FormData>(estimate, {});
  const { state: checked, onChange, onBlur } = usePatience(state, 'pet');
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.home30 !== undefined) { answer.current?.focus({ preventScroll: true }); answer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }, [state]);
  return (
    <div className="two start">
      <form action={run} className="form" noValidate onChange={onChange} onBlur={onBlur}>
        <PetFacts s={checked} v={{ species: 'dog', years: 4, sex: 'female', size: 'medium', coat: 'short', health: 'healthy', fee: 280 }} />
        <div className="form-row">
          <Field name="photos" label="Photos" state={checked} value="2" inputMode="numeric" />
          <Field name="words" label="Words in the story" state={checked} value="30" inputMode="numeric" />
        </div>
        <Submit>Estimate the wait</Submit>
      </form>
      <div ref={answer} tabIndex={-1} style={{ position: 'sticky', top: 104, outline: 0 }} aria-live="polite">
        {state.home30 === undefined ? (
          <div className="panel stack"><h2>The answer shows here</h2><p>Change the facts to match a pet, then press Estimate the wait.</p></div>
        ) : (
          <div className="panel stack-l">
            <div className="stack">
              <h2>{state.summary}</h2>
              <div className="meter"><div className="bar" aria-hidden="true"><span style={{ width: percent(state.home30) }} /></div></div>
              <p>{percent(state.wait100!)} chance of still waiting after 100 days.</p>
            </div>
            {!!state.changes?.length && (
              <div>
                <h3 style={{ marginBottom: 12 }}>What goes with a better chance</h3>
                <dl className="rows">{state.changes.map((c) => <div className="row" key={c.text}><dt>{c.text}</dt><dd className="end">{percent(c.home30)}</dd></div>)}</dl>
                <p className="small muted" style={{ marginTop: 12 }}>{state.note}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
