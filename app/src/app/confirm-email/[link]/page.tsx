import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailedLink } from '@/components/forms';
import { linkWorks } from '@/lib/auth';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false } };

export default async function ConfirmEmail({ params }: PageProps<'/confirm-email/[link]'>) {
  const { link } = await params;
  return (
    <div className="page wrap"><div className="narrow stack-l">
      <EmailedLink link={link} works={await linkWorks(link, 'email')} kind="email" />
      <p><Link href="/desk">Go to your pets</Link></p>
    </div></div>
  );
}
