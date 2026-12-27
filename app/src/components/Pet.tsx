import Image from 'next/image';
import Link from 'next/link';
import { age } from '@/lib/dates';
import { rm } from '@/lib/money';
import { photoUrls, type Pet } from '@/lib/pets';
import { blurred, blurredUpload } from './blur';

/** Rose shows a fee still to be covered. Green shows a cover or a promise. White shows a pet that has gone home. */
export function FeeTag({ pet }: { pet: Pick<Pet, 'fee_sen' | 'cover_sen' | 'status' | 'promise_until'> }) {
  if (pet.status === 'adopted') return <span className="tag home">Gone home</span>;
  if (pet.promise_until) return <span className="tag covered">Fee promised</span>;
  if (pet.cover_sen && pet.cover_sen >= pet.fee_sen) return <span className="tag covered">Fee covered</span>;
  if (pet.cover_sen) return <span className="tag covered">{rm(pet.cover_sen)} covered</span>;
  if (pet.fee_sen === 0) return <span className="tag covered">No fee</span>;
  return <span className="tag need">{rm(pet.fee_sen)}</span>;
}

export function PetPhoto({ pet, sizes, priority }: { pet: Pet; sizes: string; priority?: boolean }) {
  const [src] = photoUrls(pet);
  if (!src) return null;
  return <Image src={src} alt={pet.photo_alt} fill sizes={sizes} priority={priority} unoptimized={!pet.photo_path} {...blurred(src)} style={{ objectPosition: pet.photo_focus, ...(pet.photo_path ? {} : blurredUpload(src)) }} />;
}

export function PetCard({ pet, level: Name = 'h3' }: { pet: Pet; level?: 'h2' | 'h3' }) {
  return (
    <Link href={`/pets/${pet.slug}`} className="pet">
      <div className="photo">
        <PetPhoto pet={pet} sizes="(min-width: 900px) 300px, 50vw" />
        <span className="hang"><FeeTag pet={pet} /></span>
      </div>
      <Name className="name">{pet.name}</Name>
      <p className="muted">{age(pet.age_months)}, {pet.marked ? 'example pet' : pet.area}</p>
    </Link>
  );
}

export function PetGrid({ pets, level }: { pets: Pet[]; level?: 'h2' | 'h3' }) {
  return <div className="pets">{pets.map((p) => <PetCard key={p.id} pet={p} level={level} />)}</div>;
}
