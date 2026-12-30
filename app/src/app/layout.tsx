import type { Metadata, Viewport } from 'next';
import { Out } from '@/components/Out';
import { cookies } from 'next/headers';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';
import { CookieNotice, Floating, Header, KeepTags, Steps } from '@/components/Shell';
import { currentUser } from '@/lib/auth';
import { FILM, UPDATED } from '@/lib/content';
import { day } from '@/lib/dates';
import { env } from '@/lib/env';
import { directState } from '@/lib/promises';
import './globals.css';

const about = 'Pay a shelter pet’s adoption fee. The money is spent only when the pet goes home.';
export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: 'Waivnest: pay a shelter pet’s adoption fee', template: '%s | Waivnest' },
  description: about,
  openGraph: { siteName: 'Waivnest', type: 'website', locale: 'en_MY', title: 'Waivnest', description: about, images: [{ url: '/brand/share.png', width: 1200, height: 630, alt: 'A ginger cat beside the words: Pay a shelter pet’s adoption fee' }] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#08160f' }] };

export default async function Layout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const theme = jar.get('theme')?.value;
  const user = await currentUser().catch(() => null);
  const real = !env.live && (await directState().catch(() => null))?.open;
  return (
    <html lang="en" data-theme={theme === 'dark' || theme === 'light' ? theme : undefined} suppressHydrationWarning>
      <body>
        <a className="skip" href="#content">Skip to content</a>
        {!env.live && <aside className="notice" aria-label="About this site"><p className="wrap">{real ? 'The fund and the example pets use test money. A promise for any other pet is real money, paid to its rescuer.' : 'Test site. The pets are examples and no real money is taken.'}</p></aside>}
        <Header signedIn={!!user} />
        <main id="content" tabIndex={-1} style={{ outline: 0 }}><Steps>{children}</Steps></main>
        <Footer />
        <Floating />
        {!jar.has('cookies') && <CookieNotice />}
        <KeepTags />
      </body>
    </html>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="grid">
          <div className="brand-line">
            <Logo />
            <p style={{ maxWidth: '32ch' }}>{env.live ? `Gifts are held by ${env.fundHolder}${env.fundHolderNote ? `, ${env.fundHolderNote}` : ''}.` : 'One string attached: home.'}</p>
          </div>
          <nav aria-label="Give and adopt"><Link href="/pets">Pets</Link><Link href="/give">Give</Link><Link href="/ledger">Ledger</Link></nav>
          <nav aria-label="Rescuers"><Link href="/rescuers">For rescuers</Link><Link href="/estimate">Estimate a wait</Link><Link href="/sign-in">Sign in</Link></nav>
          <nav aria-label="About"><Link href="/how-it-works">How it works</Link><Link href="/trial">The trial</Link><Out href={FILM}>The film</Out><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        </div>
        <p className="end">
          <span>Last updated {day(UPDATED)}</span>
          <span>Made for the PetFinder.my AI Fur Good competition. Not run by PetFinder.my. <Out href="https://github.com/Charliewonders/Waivnest">Source code</Out></span>
        </p>
      </div>
    </footer>
  );
}
