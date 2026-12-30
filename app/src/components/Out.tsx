import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** Every link that leaves Waivnest. It carries a small outward arrow unless it is a button, opens a new tab, says so to screen readers, and tells the other site nothing about this page. */
export function Out({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  if (href.startsWith('mailto:')) return <a className={className} href={href}>{children}</a>;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer nofollow">{children}{!className?.includes('button') && <Icon name="out" size={16} />}<span className="sr"> (opens in a new tab)</span></a>;
}
