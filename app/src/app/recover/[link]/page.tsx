import type { Metadata } from 'next';
import Link from 'next/link';
import { NewPasswordForm } from '@/components/forms';
import { linkWorks } from '@/lib/auth';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default async function Page({ params }: PageProps<'/recover/[link]'>) {
  const { link } = await params;
  const works = await linkWorks(link, 'password');
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <h1 className="calm">{works ? 'Set a new password' : 'This link no longer works'}</h1>
      {works ? <NewPasswordForm link={link} /> : <p className="lead">It has been used or is more than an hour old. <Link href="/recover">Ask for a new one</Link></p>}
    </div></div>
  );
}
