import React, { cache } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import ProductInfiniteGrid from '@/components/ProductInfiniteGrid';
import CategoryNavigation from '@/components/CategoryNavigation';
import JsonLd from '@/components/JsonLd';
import { breadcrumbSchema, imageUrls, pageMetadata, toMetaDescription } from '@/utils/seo';
import styles from '../products.module.css';

interface Props {
  params: Promise<{ categorySlug: string }>;
  searchParams?: Promise<{ sub?: string | string[]; page?: string | string[] }>;
}

const PAGE_SIZE = 12;

function firstParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function readQuery(searchParams: Props['searchParams']) {
  const query = (await searchParams) || {};
  const sub = firstParam(query.sub) || undefined;
  const rawPage = firstParam(query.page);
  const page = rawPage === undefined ? 1 : /^\d+$/.test(rawPage) ? Number(rawPage) : NaN;
  return { sub, page, rawPage };
}

function listingPath(categorySlug: string, sub?: string, page = 1): string {
  const params = new URLSearchParams();
  if (sub) params.set('sub', sub);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return `/products/${categorySlug}${query ? `?${query}` : ''}`;
}

const getCategory = cache(async (categorySlug: string): Promise<CategoryItem | null> => {
  const res = await fetch(`http://127.0.0.1:5001/api/public/categories/${encodeURIComponent(categorySlug)}`, {
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load category: ${res.status}`);
  const data = await res.json();
  return data.success ? data.data : null;
});

const getCategoryProducts = cache(async (categorySlug: string, subSlug: string | undefined, page: number) => {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (subSlug) params.set('sub', subSlug);

  const res = await fetch(
    `http://127.0.0.1:5001/api/public/categories/${encodeURIComponent(categorySlug)}/products?${params}`,
    { cache: 'no-store' }
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load category products: ${res.status}`);
  return await res.json();
});

async function loadListing({ params, searchParams }: Props) {
  const { categorySlug } = await params;
  const { sub, page, rawPage } = await readQuery(searchParams);
  if (!Number.isInteger(page) || page < 1) notFound();

  const result = await getCategoryProducts(categorySlug, sub, page);
  if (!result || !result.success) notFound();

  const { category, data: products, subcategories = [] } = result;
  const totalProducts: number =
    typeof result.pagination?.total === 'number' ? result.pagination.total : products.length;
  const totalPages: number = result.pagination?.totalPages || 1;
  const activeSubObj: SubcategoryItem | undefined = sub
    ? subcategories.find((s: SubcategoryItem) => s.slug === sub)
    : undefined;

  return { categorySlug, sub, page, rawPage, result, category, products, subcategories, totalProducts, totalPages, activeSubObj };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const listing = await loadListing(props);
  const { category, page, totalProducts, activeSubObj } = listing;
  const categoryDetails = await getCategory(category.slug);
  const pageSuffix = page > 1 ? ` - Page ${page}` : '';

  if (activeSubObj) {
    return pageMetadata({
      title: `${activeSubObj.name} - ${category.name}${pageSuffix} | Medico Valley`,
      description: toMetaDescription(
        activeSubObj.description,
        `Explore ${activeSubObj.name} in our ${category.name} range. Precision medical models and simulators for clinical training.`
      ),
      path: listingPath(category.slug, activeSubObj.slug, page),
      image: imageUrls([activeSubObj.imageUrl, categoryDetails?.imageUrl])[0],
      imageAlt: activeSubObj.name,
      noindex: totalProducts === 0,
    });
  }

  return pageMetadata({
    title: `${category.name}${pageSuffix} | Medico Valley`,
    description: toMetaDescription(category.description, `Explore ${category.name} from Medico Valley.`),
    path: listingPath(category.slug, undefined, listing.sub ? 1 : page),
    image: imageUrls([categoryDetails?.imageUrl])[0],
    imageAlt: category.name,
    noindex: totalProducts === 0,
  });
}
interface ProductItem {
  _id: string;
  name: string;
  slug: string;
  description: string;
  mediaUrls: string[];
}

interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  heroBannerUrl?: string;
}

interface SubcategoryItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  heroBannerUrl?: string;
  heroVideoUrl?: string;
  productCount?: number;
}

async function getCategories() {
  try {
    const res = await fetch('http://127.0.0.1:5001/api/public/categories', {
      cache: 'no-store',
    });

    if (!res.ok) {
      return [];
    }

    const result = await res.json();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error fetching categories:', error);
    return [];
  }
}

export default async function CategoryProductsPage(props: Props) {
  const [listing, categories] = await Promise.all([loadListing(props), getCategories()]);
  const { categorySlug, sub, page, rawPage, result, category, products, subcategories, totalProducts, totalPages, activeSubObj } = listing;

  // Keep a single canonical URL for each listing.
  if (categorySlug !== category.slug || (sub && !activeSubObj) || (rawPage !== undefined && (page === 1 || rawPage !== String(page)))) {
    permanentRedirect(listingPath(category.slug, activeSubObj?.slug, sub && !activeSubObj ? 1 : page));
  }

  // If a category (with no subcategories) or a selected subcategory has only 1 product,
  // redirect directly to that product's detail page.
  const isSingleProductCategory =
    !sub && subcategories.length === 0 && totalProducts === 1 && products.length === 1;
  const isSingleProductSubcategory =
    Boolean(sub) && totalProducts === 1 && products.length === 1;

  if (isSingleProductCategory || isSingleProductSubcategory) {
    redirect(`/products/${categorySlug}/${products[0].slug}`);
  }

  const showsProducts = Boolean(activeSubObj) || subcategories.length === 0;
  if (page > 1 && (!showsProducts || page > totalPages)) notFound();

  const activeCategory = categories.find((item: CategoryItem) => item.slug === category.slug);

  const displayTitle = activeSubObj ? activeSubObj.name : category.name;
  const displaySubtitle = activeSubObj?.description || category.description;

  const heroVideo = activeSubObj?.heroVideoUrl || '';

  const heroImage =
    activeSubObj?.heroBannerUrl ||
    activeSubObj?.imageUrl ||
    activeCategory?.heroBannerUrl ||
    activeCategory?.imageUrl ||
    products.find((prod: ProductItem) => prod.mediaUrls?.[0] && !prod.mediaUrls[0].endsWith('.mp4'))?.mediaUrls?.[0] ||
    '';

  // Google SEO BreadcrumbList JSON-LD Schema
  const breadcrumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Products', path: '/products' },
    { name: category.name, path: `/products/${categorySlug}` },
    ...(activeSubObj ? [{ name: activeSubObj.name, path: listingPath(categorySlug, activeSubObj.slug) }] : []),
  ]);

  return (
    <div className={`${styles.categoryPage} animate-fade-in`}>
      {/* Google SEO Structured Data */}
      <JsonLd data={breadcrumbs} />

      <CategoryNavigation
        categories={categories}
        activeSlug={category.slug}
        showBackLink={false}
      />

      <section className={styles.categoryHero}>
        {/* Background photo wrapper with blur filter & dark overlay */}
        <div className={styles.categoryHeroBgWrapper}>
          {heroVideo ? (
            <video
              src={heroVideo}
              poster={heroImage || undefined}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className={styles.categoryHeroImage}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
          ) : heroImage ? (
            <Image
              src={heroImage}
              alt={displayTitle}
              fill
              unoptimized
              priority
              sizes="100vw"
              className={styles.categoryHeroImage}
            />
          ) : (
            <div className={styles.categoryHeroFallback} />
          )}
          <div className={styles.categoryHeroOverlay} />
        </div>

        <div className={styles.categoryHeroContent}>
          {/* Dynamic Breadcrumb with Subcategory Support */}
          <div className={styles.categoryBreadcrumb}>
            <Link href="/">Home</Link>
            <span className={styles.breadcrumbSeparator}>/</span>
            <Link href="/products">Products</Link>
            <span className={styles.breadcrumbSeparator}>/</span>
            {activeSubObj ? (
              <>
                <Link href={`/products/${categorySlug}`}>{category.name}</Link>
                <span className={styles.breadcrumbSeparator}>/</span>
                <span className={styles.breadcrumbCurrent}>{activeSubObj.name}</span>
              </>
            ) : (
              <span className={styles.breadcrumbCurrent}>{category.name}</span>
            )}
          </div>

          {/* Dynamic Category / Subcategory Title */}
          <h1 className={styles.categoryHeroTitle}>
            {displayTitle}
          </h1>
          <div className={styles.categoryHeroTitleRule} />

          {/* Dynamic Description */}
          {displaySubtitle && (
            <p className={styles.categoryHeroSubtitle}>
              {displaySubtitle}
            </p>
          )}

          {/* Dedicated Responsive Banner for Mobile/Tablet to prevent panoramic image cropping */}
          {(heroImage || heroVideo) && (
            <div className={styles.categoryHeroBannerMobileCard}>
              {heroVideo ? (
                <video
                  src={heroVideo}
                  poster={heroImage}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  className={styles.categoryHeroBannerMobileVideo}
                />
              ) : (
                <Image
                  src={heroImage}
                  alt={displayTitle}
                  width={768}
                  height={230}
                  unoptimized
                  priority
                  className={styles.categoryHeroBannerMobileImg}
                />
              )}
            </div>
          )}
        </div>
      </section>

      <div className={styles.categoryContentWrapper}>
        {products.length > 0 || subcategories.length > 0 ? (
          <ProductInfiniteGrid
            categorySlug={categorySlug}
            initialProducts={products}
            initialHasMore={Boolean(result.pagination?.hasMore)}
            initialTotalPages={result.pagination?.totalPages || 1}
            initialTotalProducts={result.pagination?.total || products.length}
            subcategories={subcategories}
            initialSub={sub || 'all'}
            initialPage={page}
          />
        ) : (
          <div className={styles.emptyState}>
            <h3>No Products Added Yet</h3>
            <p>There are currently no products listed under this category. Please check back later or contact support.</p>
            <Link href="/products" className="btn btn-secondary" style={{ marginTop: '24px' }}>
              Back to Directory
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
