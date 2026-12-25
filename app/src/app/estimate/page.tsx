import type { Metadata } from 'next';
import Link from 'next/link';
import { EstimateForm } from '@/components/forms';
import { model } from '@/lib/model';

export const metadata: Metadata = { title: 'Estimate a pet’s wait', description: 'Enter a pet and see its chance of a home within 30 days, and what goes with a better one.', alternates: { canonical: '/estimate' } };

export default function EstimatePage() {
  return (
    <div className="page wrap stack-l">
      <header className="stack narrow"><h1>Estimate a pet’s wait</h1>
        <p className="lead">{model.trainedOn === 'petfinder' ? 'Based on past PetFinder.my listings.' : 'A starter model trained on practice listings, not real pets yet.'} <Link href="/how-it-works#estimates">How good is it?</Link></p></header>
      <EstimateForm />
    </div>
  );
}
