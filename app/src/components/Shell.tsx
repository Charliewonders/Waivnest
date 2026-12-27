'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Logo } from './Logo';

const LINKS = [['/pets', 'Pets'], ['/ledger', 'Ledger'], ['/how-it-works', 'How it works'], ['/rescuers', 'For rescuers']] as const;

export function Header({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => { menu.current?.close(); }, [path]);
  useEffect(() => {
    let frame = 0;
    const paint = () => {
      frame = 0;
      const room = document.documentElement.scrollHeight - innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`;
    };
    const move = () => { frame ||= requestAnimationFrame(paint); };
    paint();
    addEventListener('scroll', move, { passive: true });
    addEventListener('resize', move);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', move); removeEventListener('resize', move); };
  }, [path]);
  const here = (href: string) => (path === href || path.startsWith(`${href}/`) ? 'page' : undefined);
  const account = signedIn ? (['/desk', 'Your pets'] as const) : (['/sign-in', 'Sign in'] as const);
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="brand" aria-label="Waivnest home"><Logo /></Link>
        <nav className="site-nav" aria-label="Main">
          {LINKS.map(([href, text]) => <Link key={href} href={href} aria-current={here(href)}>{text}</Link>)}
        </nav>
        <div className="tools">
          <Search />
          <ThemeSwitch />
          <Link href={account[0]} className="square only-wide" aria-label={account[1]} title={account[1]}><Icon name="user" /></Link>
          <Link href="/give" className="button plain compact only-wide">Give</Link>
          <button type="button" className="square corner only-narrow" aria-label="Open menu" onClick={() => menu.current?.showModal()}><Icon name="menu" /></button>
        </div>
      </div>
      <div className="progress" ref={bar} aria-hidden="true" />
      <dialog className="menu" ref={menu} aria-label="Menu">
        <div className="top">
          <span className="brand"><Logo /></span>
          <button type="button" className="square corner" aria-label="Close menu" onClick={() => menu.current?.close()}><Icon name="close" /></button>
        </div>
        <nav aria-label="Menu">
          {[...LINKS, account].map(([href, text]) => <Link key={href} href={href} aria-current={here(href)} onClick={() => menu.current?.close()}>{text}<Icon name="arrow" /></Link>)}
          <Link href="/give" className="button" onClick={() => menu.current?.close()}>Give</Link>
        </nav>
      </dialog>
    </header>
  );
}

function ThemeSwitch() {
  const flip = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    document.cookie = `theme=${root.dataset.theme}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button type="button" className="square theme" onClick={flip} aria-label="Switch between light and dark" title="Switch between light and dark">
      <span className="to-dark"><Icon name="moon" /></span><span className="to-light"><Icon name="sun" /></span>
    </button>
  );
}

interface Hit { href: string; title: string; note: string }

function Search() {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  useEffect(() => { dialog.current?.close(); }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog');
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); dialog.current?.showModal(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : { hits: [] })).then((r: { hits: Hit[] }) => setHits(r.hits)).catch(() => {});
    }, 160);
    return () => { clearTimeout(t); stop.abort(); };
  }, [q]);
  return (
    <>
      <button type="button" className="square" aria-label="Search the site" title="Search the site" onClick={() => dialog.current?.showModal()}><Icon name="search" /></button>
      <dialog className="dialog search-dialog" ref={dialog} aria-label="Search the site" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <form className="search-line" role="search" action="/search" onSubmit={(e) => { e.preventDefault(); dialog.current?.close(); router.push(`/search?q=${encodeURIComponent(q)}`); }}>
          <Icon name="search" />
          <input name="q" type="search" value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 2) setHits(null); }} placeholder="Pets, places, questions" aria-label="Search pets, places and questions" autoComplete="off" autoFocus />
          <button type="button" className="square corner" aria-label="Close search" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </form>
        <div className="results" aria-live="polite">
          {hits?.map((h) => <Link key={h.href + h.title} href={h.href}><span className="strong">{h.title}</span><span className="small muted">{h.note}</span></Link>)}
          {hits?.length === 0 && <p className="muted" style={{ padding: 12 }}>Nothing matches “{q}”. Try a pet’s name or a town.</p>}
        </div>
      </dialog>
    </>
  );
}

export function Floating() {
  const [low, setLow] = useState(false);
  // On a phone the shortcuts would take room from the answers people are choosing.
  const form = /^\/(give|pay|promise|estimate|join|sign-in|recover|desk|admin|adoption)/.test(usePathname());
  useEffect(() => {
    const move = () => setLow(scrollY > innerHeight);
    move();
    addEventListener('scroll', move, { passive: true });
    return () => removeEventListener('scroll', move);
  }, []);
  return (
    <aside className={form ? 'float only-wide' : 'float'} aria-label="Shortcuts">
      {low && <button type="button" aria-label="Back to top" title="Back to top" onClick={() => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}><Icon name="up" /><span>Back to top</span></button>}
      <Link href="/help#message" aria-label="Contact us" title="Contact us"><Icon name="chat" /><span>Contact us</span></Link>
    </aside>
  );
}

export function CookieNotice() {
  const path = usePathname();
  const [open, setOpen] = useState(true);
  // It would cover the button on the pages where somebody is paying.
  if (!open || /^\/(give|pay|gift|promise)/.test(path)) return null;
  return (
    <section className="cookie" aria-label="Cookies">
      <p>Cookies here only keep you signed in and remember light or dark. <Link href="/privacy">Privacy</Link></p>
      <button type="button" className="button plain compact" onClick={() => { document.cookie = 'cookies=seen; path=/; max-age=31536000; samesite=lax'; setOpen(false); }}>Close</button>
    </section>
  );
}

/** Paying has three steps in a row: choose, pay, receipt. The next one comes in from the right, an earlier one from the left. */
const stepOf = (path: string) => (/^\/(give|promise)$/.test(path) ? 1 : /^\/pay\//.test(path) ? 2 : /^\/(gift|promise)\/[^/]+$/.test(path) ? 3 : 0);
export function Steps({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [at, setAt] = useState({ path, turn: 0, way: '' });
  if (at.path !== path) {
    const from = stepOf(at.path), to = stepOf(path);
    setAt({ path, turn: at.turn + 1, way: from && to && from !== to ? (to > from ? 'forward' : 'back') : '' });
  }
  return <div className={at.way ? `${at.way} turn${at.turn % 2}` : undefined}>{children}</div>;
}

/** Keeps campaign tags from the first page of a visit, so a gift can be linked to the post that led to it. */
export function KeepTags() {
  useEffect(() => {
    const found = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith('utm_')));
    if (found.size && !sessionStorage.getItem('utm')) sessionStorage.setItem('utm', found.toString().slice(0, 600));
  }, []);
  return null;
}
export function TagField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.value = sessionStorage.getItem('utm') ?? ''; }, []);
  return <input ref={ref} type="hidden" name="utm" />;
}
