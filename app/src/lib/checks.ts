import { z } from 'zod';
import { boxed, parseRinggit, rm } from './money';
import { cleanPhone, showPhone } from './phone';
import { RULES } from './rules';

/** One set of rules for every form. The server always applies them, whatever the browser sent. */
const line = (max: number, need: string, min = 2) =>
  z.string().trim().transform((s) => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]+/g, ' ')).pipe(z.string().min(min, need).max(max, `Use ${max} characters or fewer.`));
const block = (max: number) => z.string().trim().transform((s) => s.replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e]+/g, ' ')).pipe(z.string().max(max, `Use ${max} characters or fewer.`));
const yes = z.preprocess((v) => v === 'yes' || v === 'on', z.boolean());
const pick = <T extends string>(values: readonly [T, ...T[]], need: string) => z.enum(values, { error: need });

const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email like name@example.com.').max(254));
const password = z.string().min(10, 'Use at least 10 characters.').max(200, 'Use 200 characters or fewer.');

export const giftForm = z.object({
  amount: z.string().transform((v, ctx) => {
    const sen = parseRinggit(v);
    if (sen === null) { ctx.addIssue({ code: 'custom', message: 'Enter an amount in ringgit, like 150.' }); return z.NEVER; }
    if (sen < RULES.minGiftSen) { ctx.addIssue({ code: 'custom', message: `The smallest gift is ${rm(RULES.minGiftSen)}.` }); return z.NEVER; }
    if (sen > RULES.maxGiftSen) { ctx.addIssue({ code: 'custom', message: `The largest gift here is ${rm(RULES.maxGiftSen)}. Write to us for more.` }); return z.NEVER; }
    return sen;
  }),
  pet: z.union([z.literal(''), z.uuid()]).optional().transform((v) => v || null),
  name: z.string().trim().max(60, 'Use 60 characters or fewer.').default(''),
  utm: z.string().max(600).default(''),
});

/** Whatever reaches the person. A phone number or an email is tidied, anything else is kept as typed. */
const contact = (need: string) => line(120, need, 6).transform((v) => cleanPhone(v) ?? (email.safeParse(v).data ?? v));
/** "4", "4 years" or "4yrs". */
const whole = (need: string, max: number, most: string) => z.preprocess((v) => String(v ?? '').trim().replace(/(\d)\s*[a-z]+\.?$/i, '$1') || '0', z.coerce.number({ error: need }).int(need).min(0, need).max(max, most));

export const applyForm = z.object({
  pet: z.uuid(),
  name: line(80, 'Enter your name.'),
  contact: contact('Enter a phone number or email the rescuer can use.'),
  home: pick(['house', 'flat', 'other'], 'Choose the kind of home you have.'),
  message: block(1000).default(''),
});

/** An email, or a phone number that works from any country. */
const reach = z.string().trim().transform((v, ctx) => {
  if (v.includes('@')) { const r = email.safeParse(v); if (r.success) return r.data; }
  else { const n = cleanPhone(v); if (n) return n; }
  ctx.addIssue({ code: 'custom', message: 'Enter an email, or a WhatsApp number with its country code, like +60 12 345 6789.' });
  return z.NEVER;
});
export const promiseForm = z.object({ pet: z.uuid(), name: line(80, 'Enter your name.'), contact: reach });
export const pairForm = z.object({ pair: z.string().regex(/^TR-[A-Z2-9]{6}$/), name: line(80, 'Enter your name.'), contact: reach });

/** Short links can be pointed somewhere else after they were checked. */
const SHORT = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|cutt\.ly|rebrand\.ly|shorturl\.at|linktr\.ee|lnk\.bio|tiny\.cc|rb\.gy|s\.id)$/;

export const payPageForm = z.object({
  name: line(100, 'Enter the name a donor will see on the payment page.'),
  url: z.string().trim().min(4, 'Enter the full address, starting with https://.').max(300, 'Use a shorter address.').transform((v, ctx) => {
    try {
      const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
      if (SHORT.test(u.hostname)) { ctx.addIssue({ code: 'custom', message: 'Enter the full address of the page itself, not a short link.' }); return z.NEVER; }
      if (u.protocol === 'https:' && !u.username && !u.password && !u.port && /^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(u.hostname)) return u.href;
    } catch { /* not an address */ }
    ctx.addIssue({ code: 'custom', message: 'Enter the full address, starting with https://.' });
    return z.NEVER;
  }),
});

export const joinForm = z.object({ name: line(80, 'Enter your name or the name of your shelter.'), area: line(60, 'Enter your town or state.'), email, password });
export const signInForm = z.object({ email, password: z.string().min(1, 'Enter your password.').max(200) });
export const emailForm = z.object({ email });
export const newPasswordForm = z.object({ link: z.string().max(100), password });
export const proofForm = z.object({
  proof: pick(['registry', 'website', 'call'], 'Choose what you checked.'),
  lookedAt: line(300, 'Write what you looked at.', 3),
  reached: line(300, 'Write how you reached them.', 3),
});
export const recoverForm = z.object({ email, code: line(40, 'Enter your recovery code.', 20), password });

export const petForm = z.object({
  name: line(40, 'Enter the pet’s name.', 1),
  species: pick(['dog', 'cat'], 'Choose dog or cat.'),
  years: whole('Enter whole years, or 0.', 25, 'Enter 25 or less.'),
  months: whole('Enter whole months, or 0.', 11, 'Enter 11 or less.'),
  sex: pick(['female', 'male'], 'Choose female or male.'),
  size: pick(['small', 'medium', 'large'], 'Choose the size when grown.'),
  coat: pick(['short', 'medium', 'long'], 'Choose the coat length.'),
  mixed: yes,
  health: pick(['healthy', 'minor', 'serious'], 'Choose the pet’s health.'),
  vaccinated: yes, dewormed: yes, sterilised: yes,
  fee: z.string().transform((v, ctx) => {
    const sen = v.trim() === '' ? 0 : parseRinggit(v);
    if (sen === null || sen > 100_000) { ctx.addIssue({ code: 'custom', message: 'Enter the fee in ringgit, up to 1,000. Enter 0 for no fee.' }); return z.NEVER; }
    return sen;
  }),
  photos: z.coerce.number({ error: 'Enter a number from 0 to 30.' }).int().min(0, 'Enter a number from 0 to 30.').max(30, 'Enter a number from 0 to 30.').default(1),
  area: line(60, 'Enter the town or state.').optional(),
  story: block(2000).default(''),
});

export const messageForm = z.object({
  name: line(80, 'Enter your name.'),
  contact: contact('Enter a phone number or email so we can answer.'),
  body: block(2000).pipe(z.string().min(10, 'Write a little more so we can help.')),
});

export type Errors = Record<string, string>;
export interface FormState { errors?: Errors; problem?: string; done?: string; values?: Record<string, string>; /** Fields that were checked and are right. */ good?: string[] }

const FORMS = { gift: giftForm, apply: applyForm, promise: promiseForm, payPage: payPageForm, join: joinForm, signIn: signInForm, email: emailForm, newPassword: newPasswordForm, recover: recoverForm, pet: petForm, message: messageForm };
export type FormName = keyof typeof FORMS;

/** One field against the same rules the server uses, for telling somebody about a mistake when they leave the field. */
export function checkField(form: FormName, name: string, value: string): { error?: string; clean?: string } | null {
  const rule = (FORMS[form].shape as Record<string, z.ZodType>)[name];
  if (!rule) return null;
  const r = rule.safeParse(value);
  if (!r.success) return { error: r.error.issues[0]?.message };
  if (name === 'code' || (form === 'signIn' && name === 'password')) return null; // only the account can say whether these are right
  if (name === 'fee' && typeof r.data === 'number') return { clean: boxed(r.data) };
  return typeof r.data === 'string' && name !== 'password' ? { clean: showPhone(r.data) } : {};
}

export function check<T extends z.ZodType>(form: T, data: FormData): { ok: true; value: z.output<T> } | { ok: false; state: FormState } {
  const raw = Object.fromEntries([...data.entries()].filter((e): e is [string, string] => typeof e[1] === 'string' && !e[0].startsWith('$')));
  const result = form.safeParse(raw);
  if (result.success) return { ok: true, value: result.data };
  const errors: Errors = {};
  for (const i of result.error.issues) errors[String(i.path[0] ?? 'form')] ??= i.message;
  const { password: _hidden, code: _code, ...values } = raw;
  return { ok: false, state: { errors, values } };
}
