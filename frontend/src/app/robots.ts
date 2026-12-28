import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/utils/api';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // /api/public/ stays crawlable because pages render content from it.
      // /admin pages stay crawlable so search engines can read their noindex directive.
      disallow: ['/api/admin/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
