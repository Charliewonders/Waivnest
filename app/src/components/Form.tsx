'use client';

import { startTransition, useActionState, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormState } from '@/lib/checks';
import { Icon, type IconName } from './Icon';

type Action = (state: FormState, data: FormData) => Promise<FormState>;

/** Every form on the site. Shows problems next to the field, moves focus to the first one, and says when it worked. */
export function Form({ action, children, submit, icon, className = 'form', onDone, compact, plain, once, wait }: {
  action: Action; children?: ReactNode | ((s: FormState) => ReactNode); submit: string; icon?: IconName; className?: string;
  onDone?: (s: FormState) => ReactNode; compact?: boolean; plain?: boolean; once?: boolean; wait?: boolean;
}) {
  const [answer, run, busy] = useActionState(action, {});
  const [fixed, setFixed] = useState<{ answer: FormState; names: string[] }>({ answer, names: [] });
  const ref = useRef<HTMLFormElement>(null);
  // A problem disappears from a field as soon as that field is changed.
  const names = fixed.answer === answer ? fixed.names : [];
  const state = answer.errors && names.length ? { ...answer, errors: Object.fromEntries(Object.entries(answer.errors).filter(([k]) => !names.includes(k))) } : answer;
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
    <form ref={ref} action={run} className={className} noValidate
      onSubmit={(e) => { e.preventDefault(); if (busy || wait) return; const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}
      onChange={(e) => { const { name } = e.target as unknown as HTMLInputElement; if (answer.errors?.[name] && !names.includes(name)) setFixed({ answer, names: [...names, name] }); }}>
      {typeof children === 'function' ? children(state) : children}
      {state.problem && <p className="message bad" role="alert"><Icon name="warn" />{state.problem}</p>}
      {state.done && <Success>{state.done}</Success>}
      <Submit icon={icon} compact={compact} plain={plain} busy={busy || wait}>{submit}</Submit>
    </form>
  );
}

export function Success({ children }: { children: ReactNode }) {
  return <p className="message" role="status"><Icon name="check" />{children}</p>;
}

export function Submit({ children, icon, compact, plain, busy }: { children: ReactNode; icon?: IconName; compact?: boolean; plain?: boolean; busy?: boolean }) {
  const { pending: sending } = useFormStatus();
  const pending = sending || !!busy;
  return (
    <div>
      <button className={`button${compact ? ' compact' : ''}${plain ? ' plain' : ''}`} type="submit" disabled={pending}>
        {pending ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={20} />}
        {children}
      </button>
      <span className="sr" role="status">{pending ? 'Working' : ''}</span>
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
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-h`}>{hint}</p>}
      {options ? <select {...shared}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        : rows ? <textarea {...shared} rows={rows} maxLength={rest.maxLength} />
        : type === 'file' ? <input id={id} name={name} className="input" type="file" accept={rest.accept} multiple={rest.multiple} aria-invalid={error ? true : undefined} aria-describedby={about} />
        : <input {...shared} type={type} {...rest} />}
      {error && <FieldError id={`${id}-e`}>{error}</FieldError>}
    </div>
  );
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
      <label htmlFor={id}>{label}</label>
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

/** Asks once before a step that cannot be taken back. */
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
