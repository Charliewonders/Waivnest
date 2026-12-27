import type { Metadata } from 'next';
import { EmailedLink } from '@/components/forms';
import { linkWorks } from '@/lib/auth';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default async function Page({ params }: PageProps<'/recover/[link]'>) {
  const { link } = await params;
  return (
    <div className="page wrap"><div className="narrow stack-l" style={{ maxWidth: 480 }}>
      <EmailedLink link={link} works={await linkWorks(link, 'password')} kind="password" />
    </div></div>
  );
}
