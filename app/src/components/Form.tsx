'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState, useTransition, type ChangeEvent, type FocusEvent, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormName, FormState } from '@/lib/checks';
import { Icon, type IconName } from './Icon';

type Action = (state: FormState, data: FormData) => Promise<FormState>;

/**
 * Waits until somebody has left a field, then checks it with the server's own rules. The rules load the first time
 * they are needed. A message goes away as soon as the field is changed.
 */
export function usePatience(answer: FormState, rules?: FormName) {
  type Seen = Record<string, { error?: string; good?: boolean }>;
  const [kept, setKept] = useState<{ answer: FormState; seen: Seen }>({ answer, seen: {} });
  const seen = kept.answer === answer ? kept.seen : {};
  const put = (name: string, what: Seen[string]) => setKept((k) => ({ answer, seen: { ...(k.answer === answer ? k.seen : {}), [name]: what } }));
  const errors = { ...answer.errors };
  for (const [name, s] of Object.entries(seen)) { if (s.error) errors[name] = s.error; else delete errors[name]; }
  const state: FormState = { ...answer, errors: Object.keys(errors).length ? errors : undefined, good: Object.keys(seen).filter((n) => seen[n]!.good) };
  const onChange = (e: ChangeEvent<HTMLFormElement>) => {
    const box = e.target as unknown as HTMLInputElement;
    const name = box.name === 'quick' ? 'amount' : box.name; // the ready-made amounts fill in the amount
    if (errors[name] || seen[name]) put(name, {});
  };
  const onBlur = (e: FocusEvent<HTMLFormElement>) => {
    const box = e.target as unknown as HTMLInputElement;
    const { name, value } = box;
    // Somebody on the way to the button gets the full check there, and nothing may move under the pointer.
    if (!rules || !name || !value.trim() || ['radio', 'checkbox', 'file', 'hidden'].includes(box.type) || (e.relatedTarget as HTMLElement | null)?.closest('button[type=submit]')) return;
    void Promise.all([import('@/lib/checks'), new Promise((r) => setTimeout(r, 180))]).then(([{ checkField }]) => {
      if (!box.isConnected || box.value !== value) return;
      const found = checkField(rules, name, value);
      if (!found) return;
      if (found.clean !== undefined && found.clean !== value && !box.dataset.plain) box.value = found.clean;
      put(name, found.error ? { error: found.error } : { good: true });
    });
  };
  return { state, onChange, onBlur };
}

/** Every form on the site. Shows problems next to the field, moves focus to the first one, and says when it worked. */
export function Form({ action, children, submit, icon, className = 'form', onDone, compact, plain, bare, once, wait, rules }: {
  action: Action; children?: ReactNode | ((s: FormState) => ReactNode); submit: string; icon?: IconName; className?: string;
  onDone?: (s: FormState) => ReactNode; compact?: boolean; plain?: boolean; bare?: boolean; once?: boolean; wait?: boolean; rules?: FormName;
}) {
  const [answer, run, busy] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const { state, onChange, onBlur } = usePatience(answer, rules);
  useEffect(() => {
    if (answer.done) ref.current?.reset();
    if (answer.errors) {
      const first = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (first?.querySelector<HTMLElement>('input') ?? first)?.focus();
    }
  }, [answer]);
  if (state.done && onDone) return <>{onDone(state)}</>;
  if (state.done && once) return <Success>{state.done}</Success>;
  return (
    // Sent by hand so that the page keeps what was typed, photos included, when something needs fixing. Works without scripts too.
    <form ref={ref} action={run} className={className} noValidate onChange={onChange} onBlur={onBlur}
      onSubmit={(e) => { e.preventDefault(); if (busy || wait) return; const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      {typeof children === 'function' ? children(state) : children}
      {state.problem && <p className="message bad" role="alert"><Icon name="warn" />{state.problem}</p>}
      {state.done && <Success>{state.done}</Success>}
      <Submit icon={icon} compact={compact} plain={plain} bare={bare} busy={busy || wait} done={answer.done ? answer : undefined}>{submit}</Submit>
    </form>
  );
}

export function Success({ children }: { children: ReactNode }) {
  return <p className="message" role="status"><Icon name="check" />{children}</p>;
}

/** What a button says while it works and once it has worked, by the word it starts with. */
const STATUS: Record<string, readonly [string, string]> = {
  Save: ['Saving', 'Saved'], Set: ['Saving', 'Saved'], List: ['Listing', 'Listed'], Send: ['Sending', 'Sent'], Email: ['Sending', 'Sent'], Create: ['Creating', 'Created'],
  Sign: ['Signing in', 'Signed in'], Continue: ['Opening', 'Opened'], Pay: ['Paying', 'Paid'], Promise: ['Promising', 'Promised'], Estimate: ['Estimating', 'Estimated'], Confirm: ['Confirming', 'Confirmed'],
};
const statusOf = (label: ReactNode) => STATUS[typeof label === 'string' ? label.split(' ')[0]! : ''] ?? ['Working', 'Done'];

/** The button keeps its size while its words change from the act, to working, to done. */
export function Submit({ children, icon, compact, plain, bare, busy, done }: { children: ReactNode; icon?: IconName; compact?: boolean; plain?: boolean; bare?: boolean; busy?: boolean; done?: object }) {
  const { pending: sending } = useFormStatus();
  const pending = sending || !!busy;
  const [over, setOver] = useState<object | undefined>();
  useEffect(() => { if (!done) return; const t = setTimeout(() => setOver(done), 2500); return () => clearTimeout(t); }, [done]);
  const now = pending ? 1 : done && over !== done ? 2 : 0;
  const [working, worked] = statusOf(children);
  const hide = (i: number) => (now === i ? undefined : 'off');
  return (
    <div>
      <button className={bare ? 'undo' : `button${compact ? ' compact' : ''}${plain ? ' plain' : ''}`} type="submit" disabled={pending}>
        <span className="swap">
          <span className={hide(0)}>{icon && <Icon name={icon} size={20} />}{children}</span>
          <span className={hide(1)}><span className="spinner" aria-hidden="true" />{working}</span>
          <span className={hide(2)}><Icon name="check" size={20} />{worked}</span>
        </span>
      </button>
      <span className="sr" role="status">{now === 1 ? working : ''}</span>
    </div>
  );
}

interface FieldProps {
  name: string; label: string; state: FormState; hint?: string; type?: string; value?: string | number; autoComplete?: string; inputMode?: 'numeric' | 'decimal' | 'email' | 'tel';
  options?: readonly (readonly [string, string])[]; rows?: number; maxLength?: number; minLength?: number; required?: boolean; accept?: string; multiple?: boolean;
}

/** A labelled text box, long text box, list or file picker. */
export function Field({ name, label, state, hint, type = 'text', value, options, rows, required, ...rest }: FieldProps) {
  const id = useId();
  const error = state.errors?.[name];
  const about = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const shared = { id, name, required, className: 'input', 'aria-invalid': error ? true : undefined, 'aria-describedby': about, defaultValue: state.values?.[name] ?? value };
  return (
    <div className="control" key={state.values?.[name]}>
      <label htmlFor={id}>{label}<Right state={state} name={name} /></label>
      {hint && <p className="hint" id={`${id}-h`}>{hint}</p>}
      {options ? <select {...shared}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        : rows ? <textarea {...shared} rows={rows} maxLength={rest.maxLength} />
        : type === 'file' ? <input id={id} name={name} className="input" type="file" accept={rest.accept} multiple={rest.multiple} aria-invalid={error ? true : undefined} aria-describedby={about} />
        : <input {...shared} type={type} {...rest} />}
      {error && <FieldError id={`${id}-e`}>{error}</FieldError>}
    </div>
  );
}

/** A tick beside the label once a field is right. */
export function Right({ state, name }: { state: FormState; name: string }) {
  return state.good?.includes(name) ? <Icon name="check" size={18} /> : null;
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return <p className="field-error" id={id}><Icon name="warn" size={18} />{children}</p>;
}

/** Pick one. Real radio buttons, so arrow keys work. */
export function Choices({ name, label, state, options, value }: { name: string; label: string; state: FormState; options: readonly (readonly [string, string, IconName?])[]; value?: string }) {
  const error = state.errors?.[name];
  const id = useId();
  const chosen = state.values?.[name] ?? value;
  return (
    <fieldset className="control" role="radiogroup" aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} key={chosen}>
      <legend className="label">{label}</legend>
      <div className="choices">
        {options.map(([v, text, icon]) => (
          <label className="choice" key={v}>
            <input type="radio" name={name} value={v} defaultChecked={chosen === v} />
            <span>{icon && <Icon name={icon} />}{text}</span>
          </label>
        ))}
      </div>
      {error && <FieldError id={id}>{error}</FieldError>}
    </fieldset>
  );
}

export function Tick({ name, label, state, value }: { name: string; label: string; state: FormState; value?: boolean }) {
  const on = state.values ? state.values[name] === 'yes' : value;
  return <label className="tick" key={String(on)}><input type="checkbox" name={name} value="yes" defaultChecked={on} />{label}</label>;
}

export function Password({ name, label, state, hint, autoComplete }: { name: string; label: string; state: FormState; hint?: string; autoComplete: 'current-password' | 'new-password' }) {
  const id = useId();
  const [seen, setSeen] = useState(false);
  const error = state.errors?.[name];
  return (
    <div className="control">
      <label htmlFor={id}>{label}<Right state={state} name={name} /></label>
      {hint && <p className="hint" id={`${id}-h`}>{hint}</p>}
      <div className="with-button">
        <input id={id} name={name} className="input" type={seen ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false}
          aria-invalid={error ? true : undefined} aria-describedby={[hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined} />
        <button type="button" className="square" onClick={() => setSeen(!seen)} aria-label={seen ? 'Hide password' : 'Show password'} title={seen ? 'Hide password' : 'Show password'}>
          <Icon name={seen ? 'eyeOff' : 'eye'} />
        </button>
      </div>
      {error && <FieldError id={`${id}-e`}>{error}</FieldError>}
    </div>
  );
}

/** Asks once before a step that cannot be taken back, or that tells somebody else. */
export function ConfirmForm({ action, fields, open, title, body, confirm, plain = true, children }: {
  action: Action; fields: Record<string, string>; open: string; title: string; body: string; confirm: string; plain?: boolean; children?: ReactNode;
}) {
  const [state, run] = useActionState(action, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { if (state.done || state.problem) dialog.current?.close(); }, [state]);
  return (
    <div>
      <button type="button" className={`button compact${plain ? ' plain' : ''}`} onClick={() => dialog.current?.showModal()}>{open}</button>
      {state.problem && <FieldError>{state.problem}</FieldError>}
      {state.done && <p className="small" role="status">{state.done}</p>}
      <dialog className="dialog" ref={dialog} aria-labelledby={id}>
        <form action={run} className="stack">
          <h3 id={id}>{title}</h3>
          <p>{body}</p>
          {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {children}
          <div className="actions">
            <Submit>{confirm}</Submit>
            <button type="button" className="button plain" onClick={() => dialog.current?.close()}>Go back</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

const Undoing = createContext<{ run: (now: UndoStep) => void; busy: boolean }>({ run: () => {}, busy: false });
interface UndoStep { action: Action; fields: Record<string, string>; undo: Record<string, string> }

/** Holds the line "Done. Undo" above a list, because the row it belongs to may be gone. */
export function Undoable({ children }: { children: ReactNode }) {
  const [last, setLast] = useState<{ text: string; bad?: boolean; step?: UndoStep }>();
  const [busy, start] = useTransition();
  const undo = useRef<HTMLButtonElement>(null);
  // The button that was pressed goes away with its row, so the keyboard moves on to Undo.
  useEffect(() => { if (last?.step) undo.current?.focus(); }, [last]);
  const run = (step: UndoStep, back = false) => start(async () => {
    const data = new FormData();
    for (const [k, v] of Object.entries(back ? step.undo : step.fields)) data.set(k, v);
    const r = await step.action({}, data);
    setLast({ text: r.problem ?? r.done ?? '', bad: !!r.problem, step: back || r.problem ? undefined : step });
  });
  return (
    <Undoing value={{ busy, run }}>
      <div role="status">{last && <p className={`message${last.bad ? ' bad' : ''}`}><Icon name={last.bad ? 'warn' : 'check'} /><span>{last.text}{last.step && <> <button type="button" ref={undo} className="undo" disabled={busy} onClick={() => run(last.step!, true)}>Undo</button></>}</span></p>}</div>
      {children}
    </Undoing>
  );
}

/** Does it right away. For steps that can be taken back, so nobody is asked first. */
export function UndoButton({ children, ...step }: UndoStep & { children: ReactNode }) {
  const { run, busy } = useContext(Undoing);
  const [mine, setMine] = useState(false);
  return <button type="button" className="button plain compact" disabled={busy} onClick={() => { setMine(true); run(step); }}><span className="swap"><span className={busy && mine ? 'off' : undefined}>{children}</span><span className={busy && mine ? undefined : 'off'}><span className="spinner" aria-hidden="true" />Saving</span></span></button>;
}

export function CopyButton({ text, label, done = 'Copied' }: { text: string; label: string; done?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const box = document.createElement('textarea');
      box.value = text; document.body.append(box); box.select(); document.execCommand('copy'); box.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button type="button" className="button plain compact" onClick={copy}>
      <Icon name={copied ? 'check' : 'copy'} size={20} /><span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}
