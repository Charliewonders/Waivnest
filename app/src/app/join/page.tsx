import type { Metadata } from 'next';
import Link from 'next/link';
import { JoinForm } from '@/components/forms';

export const metadata: Metadata = { title: 'Create an account', description: 'Join as a rescuer or shelter to list pets.' };

export default function Page() {
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <h1 className="calm">Create a rescuer account</h1>
      <JoinForm />
      <p className="until-done">Already have one? <Link href="/sign-in">Sign in</Link><br /><span className="small muted">By joining you accept the <Link href="/terms">terms</Link>.</span></p>
    </div></div>
  );
}
