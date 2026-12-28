import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { absoluteUrl, imageUrls } from '@/utils/seo';

const API_URL = 'http://127.0.0.1:5001/api/public';
const MAX_IMAGES_PER_URL = 10;

interface Slugged {
  slug: string;
  updatedAt?: string;
  createdAt?: string;
  imageUrl?: string;
}

interface ProductItem extends Slugged {
  category?: Slugged;
  subcategory?: Slugged;
  mediaUrls?: string[];
}

async function fetchList<T>(path: string): Promise<T[]> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`Sitemap: ${path} returned ${res.status}`);
  const result = await res.json();
  if (!result.success || !Array.isArray(result.data)) throw new Error(`Sitemap: invalid response from ${path}`);
  return result.data;
}

// Next.js writes sitemap values into XML without escaping them.
function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function latest(items: Slugged[]): string | undefined {
  let max = 0;
  for (const item of items) {
    const time = Date.parse(item.updatedAt || item.createdAt || '');
    if (time > max) max = time;
  }
  return max ? new Date(max).toISOString() : undefined;
}

function entry(path: string, lastModified?: string, images: (string | undefined)[] = []): MetadataRoute.Sitemap[number] {
  const pageImages = imageUrls(images).slice(0, MAX_IMAGES_PER_URL).map(xmlEscape);
  return {
    url: xmlEscape(absoluteUrl(path)),
    ...(lastModified ? { lastModified } : {}),
    ...(pageImages.length ? { images: pageImages } : {}),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Generated on request so production builds don't depend on the backend being up.
  await connection();

  const [categories, products, blogs] = await Promise.all([
    fetchList<Slugged>('/categories'),
    fetchList<ProductItem>('/products'),
    fetchList<Slugged>('/blogs'),
  ]);

  const subcategoriesByCategory = await Promise.all(
    categories.map((cat) => fetchList<Slugged>(`/categories/${encodeURIComponent(cat.slug)}/subcategories`))
  );

  const catalogUpdated = latest([...categories, ...products]);

  const entries: MetadataRoute.Sitemap = [
    entry('/', latest([...categories, ...products, ...blogs])),
    entry('/products', catalogUpdated),
    entry('/simulation-centre'),
    entry('/blog', latest(blogs)),
    entry('/contact-us'),
  ];

  categories.forEach((cat, index) => {
    const catProducts = products.filter((p) => p.category?.slug === cat.slug);
    if (catProducts.length === 0) return;

    const subs = subcategoriesByCategory[index];
    const catPath = `/products/${cat.slug}`;

    // Single-product listings redirect to the product page, so only the product is listed.
    if (!(subs.length === 0 && catProducts.length === 1)) {
      entries.push(entry(catPath, latest([cat, ...subs, ...catProducts]), [cat.imageUrl]));
    }

    for (const sub of subs) {
      const subProducts = catProducts.filter((p) => p.subcategory?.slug === sub.slug);
      if (subProducts.length > 1) {
        entries.push(entry(`${catPath}?sub=${sub.slug}`, latest([sub, ...subProducts]), [sub.imageUrl]));
      }
    }

    for (const product of catProducts) {
      entries.push(entry(`${catPath}/${product.slug}`, latest([product]), product.mediaUrls || []));
    }
  });

  for (const blog of blogs) {
    entries.push(entry(`/blog/${blog.slug}`, latest([blog]), [blog.imageUrl]));
  }

  return entries;
}
