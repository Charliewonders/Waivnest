import type { Metadata } from 'next';
import Link from 'next/link';
import { emailStep } from '@/app/actions';
import { Form } from '@/components/Form';
import { linkWorks } from '@/lib/auth';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false } };

export default async function ConfirmEmail({ params }: PageProps<'/confirm-email/[link]'>) {
  const { link } = await params;
  return (
    <div className="page wrap"><div className="narrow stack-l">
      {(await linkWorks(link, 'email')) ? <>
        <h1 className="calm">Confirm your email</h1>
        <Form action={emailStep} submit="Confirm my email" once><input type="hidden" name="link" value={link} /><input type="hidden" name="step" value="confirm" /></Form>
      </> : <>
        <h1 className="calm">This link no longer works</h1>
        <p className="lead">It has been used or is too old. You can ask for a new one on your desk.</p>
      </>}
      <p><Link href="/desk">Go to your pets</Link></p>
    </div></div>
  );
}
