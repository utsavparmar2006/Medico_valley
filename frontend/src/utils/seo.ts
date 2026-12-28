import type { Metadata } from 'next';
import { SITE_URL } from '@/utils/api';

export const SITE_NAME = 'Medico Valley';
export const SITE_DESCRIPTION =
  'Medico Valley supplies medical simulators, task trainers and anatomy models, and helps plan and build simulation centres for clinical training.';
export const DEFAULT_OG_IMAGE = '/og-image.jpg';
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

const VIDEO_EXTENSION = /\.(mp4|m4v|webm|mov|ogg)(\?|#|$)/i;

export function absoluteUrl(path: string): string {
  if (path === '/' || path === '') return SITE_URL;
  return new URL(path, `${SITE_URL}/`).href;
}

export function imageUrls(urls: (string | undefined | null)[]): string[] {
  const images = urls
    .filter((url): url is string => Boolean(url && url.trim()) && !VIDEO_EXTENSION.test(url!))
    .map((url) => absoluteUrl(url.trim()));
  return Array.from(new Set(images));
}

export function toMetaDescription(text: string | undefined | null, fallback = SITE_DESCRIPTION): string {
  const clean = (text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 157);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:-]+$/, '')}...`;
}

interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
}

export function pageMetadata({
  title,
  description,
  path,
  image,
  imageAlt,
  type = 'website',
  publishedTime,
  modifiedTime,
  noindex = false,
}: PageMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const ogImage = image
    ? { url: image, alt: imageAlt || title }
    : { url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME };

  return {
    title,
    description,
    alternates: { canonical: url },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      locale: 'en_IN',
      images: [ogImage],
      ...(type === 'article' ? { type, publishedTime, modifiedTime } : { type }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage.url],
    },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: SITE_NAME,
  legalName: 'Medico Valley Pvt. Ltd.',
  url: SITE_URL,
  logo: absoluteUrl('/medico-valley-logo-dark.png'),
  email: 'info@medicovalley.in',
  telephone: '+91-9768156266',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Pune',
    addressRegion: 'Maharashtra',
    postalCode: '411045',
    addressCountry: 'IN',
  },
  sameAs: [
    'https://www.linkedin.com/company/medicovalley-enterprises/',
    'https://www.facebook.com/share/1DEYDgF49w/',
    'https://www.youtube.com/@medicovalley',
    'https://www.instagram.com/_medicovalley',
  ],
};

export const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { '@id': ORGANIZATION_ID },
};
