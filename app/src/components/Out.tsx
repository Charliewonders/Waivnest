import type { ReactNode } from 'react';

/** Every link that leaves Waivnest. It opens a new tab, says so to screen readers, and tells the other site nothing about this page. */
export function Out({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  if (href.startsWith('mailto:')) return <a className={className} href={href}>{children}</a>;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer nofollow">{children}<span className="sr"> (opens in a new tab)</span></a>;
}
