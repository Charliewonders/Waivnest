import type { Metadata } from 'next';
import { PetForm } from '@/components/forms';
import { requireUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'List a pet', robots: { index: false } };

export default async function New() {
  const user = await requireUser();
  return <div className="page wrap"><div className="narrow stack-l"><h1 className="calm">List a pet</h1><PetForm area={user.area} /></div></div>;
}
