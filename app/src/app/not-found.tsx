import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Page not found' };
export default function NotFound() {
  return <div className="page wrap"><div className="narrow stack-l"><h1>This page does not exist</h1><p className="lead">The link may be old, or the pet may no longer be listed.</p><div className="actions"><Link className="button" href="/pets">See all pets</Link></div></div></div>;
}
