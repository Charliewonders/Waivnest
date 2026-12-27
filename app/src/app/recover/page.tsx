import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailLinkForm, RecoverForm } from '@/components/forms';
import { mailOn } from '@/lib/mail';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default function Page() {
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <h1 className="calm">Set a new password</h1>
      {mailOn() && <section className="stack"><h2 className="name">By email</h2><EmailLinkForm /></section>}
      <section className="stack">{mailOn() && <h2 className="name">With your recovery code</h2>}<RecoverForm /></section>
      <p>{!mailOn() && <>Lost the code too? <Link href="/help#message">Write to us</Link><br /></>}<Link href="/sign-in">Go back to sign in</Link></p>
    </div></div>
  );
}
