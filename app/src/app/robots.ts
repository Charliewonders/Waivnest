import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/desk', '/admin', '/gift/', '/adoption/', '/pay/', '/promise/', '/recover/', '/confirm-email/'] }, sitemap: `${env.siteUrl}/sitemap.xml` };
}
