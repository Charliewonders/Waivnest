import type { Metadata } from 'next';
import Link from 'next/link';
import { RecoverForm } from '@/components/forms';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default function Page() {
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <h1 className="calm">Set a new password</h1>
      <RecoverForm />
      <p><Link href="/sign-in">Go back to sign in</Link></p>
    </div></div>
  );
}
