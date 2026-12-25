import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInForm } from '@/components/forms';
import { currentUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function Page() {
  if (await currentUser()) redirect('/desk');
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <h1 className="calm">Sign in</h1>
      <SignInForm />
      <p>New here? <Link href="/join">Create an account</Link><br />Forgot your password? <Link href="/recover">Use your recovery code</Link></p>
    </div></div>
  );
}
