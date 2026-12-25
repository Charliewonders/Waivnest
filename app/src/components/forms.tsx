'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { askToAdopt, estimate, give, joinAction, recoverAction, savePet, sendMessage, signInAction, type Estimate } from '@/app/actions';
import type { FormState } from '@/lib/checks';
import { rm } from '@/lib/money';
import { percent } from '@/lib/percent';
import { Choices, CopyButton, Field, FieldError, Form, Password, Submit, Tick } from './Form';
import { TagField } from './Shell';

export function ApplyForm({ petId }: { petId: string }) {
  return (
    <Form action={askToAdopt} submit="Send my request">
      {(s) => (
        <>
          <input type="hidden" name="pet" value={petId} />
          <Field name="name" label="Your name" state={s} autoComplete="name" />
          <Field name="contact" label="Phone or email" hint="Only the rescuer sees this." state={s} autoComplete="tel" />
          <Choices name="home" label="Your home" state={s} options={[['house', 'House'], ['flat', 'Flat'], ['other', 'Other']]} />
          <Field name="message" label="Anything the rescuer should know" hint="Other pets, children, time at home. You can leave this empty." state={s} rows={4} maxLength={1000} />
        </>
      )}
    </Form>
  );
}

export function GiveForm({ pet, submit }: { pet: { id: string; name: string; feeSen: number } | null; submit: string }) {
  const amounts = [...new Set([...(pet ? [pet.feeSen / 100] : []), 50, 150, 300])].slice(0, 4);
  return (
    <Form action={give} submit={submit} icon="arrow">
      {(s) => (
        <>
          <Amount amounts={amounts} start={pet ? pet.feeSen / 100 : 150} state={s} pet={pet?.name} />
          <Field name="name" label="Name for the receipt" hint="You can leave this empty." state={s} autoComplete="name" maxLength={60} />
          <input type="hidden" name="pet" value={pet?.id ?? ''} />
          <TagField />
        </>
      )}
    </Form>
  );
}

function Amount({ amounts, start, state, pet }: { amounts: number[]; start: number; state: FormState; pet?: string }) {
  const [value, setValue] = useState(state.values?.amount ?? String(start));
  const error = state.errors?.amount;
  return (
    <fieldset className="control">
      <legend className="label">Amount</legend>
      <div className="choices" style={{ marginBottom: 16 }}>
        {amounts.map((a, i) => (
          <label className="choice" key={a}>
            <input type="radio" name="quick" value={a} checked={Number(value) === a} onChange={() => setValue(String(a))} />
            <span>{rm(a * 100)}{pet && i === 0 ? ', the full fee' : ''}</span>
          </label>
        ))}
      </div>
      <label htmlFor="amount">Or enter an amount in ringgit</label>
      <input id="amount" name="amount" className="input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'amount-e' : undefined} autoComplete="off" />
      {error && <FieldError id="amount-e">{error}</FieldError>}
    </fieldset>
  );
}

function SaveCode({ code, title }: { code: string; title: string }) {
  return (
    <div className="stack" role="status">
      <h2>{title}</h2>
      <p className="lead">Save this recovery code. It is the only way back in if you forget your password, and it is shown once.</p>
      <p className="panel big" style={{ overflowWrap: 'anywhere' }}>{code}</p>
      <div className="actions"><CopyButton text={code} label="Copy code" /><Link className="button compact" href="/desk">Go to your pets</Link></div>
    </div>
  );
}

export const JoinForm = () => (
  <Form action={joinAction} submit="Create account" onDone={(s) => <SaveCode code={s.done!} title="Your account is ready" />}>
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
  <Form action={signInAction} submit="Sign in">
    {(s) => (
      <>
        <Field name="email" label="Email" type="email" state={s} autoComplete="email" />
        <Password name="password" label="Password" state={s} autoComplete="current-password" />
      </>
    )}
  </Form>
);

export const RecoverForm = () => (
  <Form action={recoverAction} submit="Set new password" onDone={(s) => <SaveCode code={s.done!} title="Your password is changed" />}>
    {(s) => (
      <>
        <Field name="email" label="Email" type="email" state={s} autoComplete="email" />
        <Field name="code" label="Recovery code" hint="The code you saved when you joined." state={s} autoComplete="off" />
        <Password name="password" label="New password" hint="At least 10 characters." state={s} autoComplete="new-password" />
      </>
    )}
  </Form>
);

export const MessageForm = () => (
  <Form action={sendMessage} submit="Send message" once>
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
        <Field name="months" label="and months" state={s} value={str('months') ?? '0'} inputMode="numeric" />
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

export function PetForm({ known, area }: { known?: Known; area?: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <Form action={savePet} submit={known ? 'Save changes' : 'List this pet'}>
      {(s) => (
        <>
          {known && <input type="hidden" name="id" value={String(known.id)} />}
          <Field name="name" label="Pet’s name" state={s} value={known?.name as string} maxLength={40} />
          <div onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }}>
            <Field name="photo" label="Main photo" hint={known ? 'Choose a file only to replace the current photo.' : 'JPG, PNG or WebP, up to 4 MB.'} type="file" accept="image/jpeg,image/png,image/webp" state={s} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="The photo you chose" onError={() => setPreview(null)} style={{ width: 200, aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 12 }} />}
          <PetFacts s={s} v={known} />
          <Field name="photos" label="How many photos you have of this pet" hint="More photos usually means a shorter wait." state={s} value={(known?.photos as string) ?? '1'} inputMode="numeric" />
          <Field name="area" label="Town or state" state={s} value={(known?.area as string) ?? area} />
          <Field name="story" label="About this pet" hint="Temper, habits, how it came to you. About 80 words works well." state={s} value={known?.story as string} rows={6} maxLength={2000} />
        </>
      )}
    </Form>
  );
}

export function EstimateForm() {
  const [state, run] = useActionState<Estimate, FormData>(estimate, {});
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.home30 !== undefined) { answer.current?.focus({ preventScroll: true }); answer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }, [state]);
  return (
    <div className="two start">
      <form action={run} className="form" noValidate>
        <PetFacts s={state} v={{ species: 'dog', years: 4, sex: 'female', size: 'medium', coat: 'short', health: 'healthy', fee: 280 }} />
        <div className="form-row">
          <Field name="photos" label="Photos" state={state} value="2" inputMode="numeric" />
          <Field name="words" label="Words in the story" state={state} value="30" inputMode="numeric" />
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
                <p className="small muted" style={{ marginTop: 12 }}>These are patterns in past listings. They do not promise a result.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
