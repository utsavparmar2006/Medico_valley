'use client';

import { useEffect, useRef, useState } from 'react';
import { getBackendUrl } from '@/utils/api';
import Image from 'next/image';
import Link from 'next/link';
import styles from '@/app/products/products.module.css';

interface ProductItem {
  _id: string;
  name: string;
  slug: string;
  mediaUrls: string[];
}

interface SubcategoryItem {
  _id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  productCount?: number;
}

interface Props {
  categorySlug: string;
  initialProducts: ProductItem[];
  initialHasMore: boolean;
  initialTotalPages?: number;
  initialTotalProducts?: number;
  subcategories?: SubcategoryItem[];
  initialSub?: string;
  initialPage?: number;
}

interface PageLinkProps {
  href: string;
  target: number;
  disabled?: boolean;
  current?: boolean;
  onSelect: (page: number) => void;
  style: React.CSSProperties;
  children: React.ReactNode;
}

// A real link so crawlers can follow pagination; normal clicks stay client-side.
function PageLink({ href, target, disabled, current, onSelect, style, children }: PageLinkProps) {
  const linkStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'var(--font-ui)',
    letterSpacing: 'normal',
    lineHeight: 'normal',
    textDecoration: 'none',
    transition: 'none',
    ...style,
  };

  if (disabled) {
    return (
      <button type="button" disabled style={linkStyle}>
        {children}
      </button>
    );
  }

  return (
    <a
      href={href}
      aria-current={current ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onSelect(target);
      }}
      style={linkStyle}
    >
      {children}
    </a>
  );
}

const PAGE_SIZE = 12;

interface ProductCardProps {
  prod: ProductItem;
  categorySlug: string;
}

function ProductCardItem({ prod, categorySlug }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const cardRef = useRef<HTMLAnchorElement | null>(null);

  // Clear hover on outside touch
  useEffect(() => {
    if (!isHovered) return;
    const handleClickOutside = (e: TouchEvent | MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setIsHovered(false);
      }
    };
    document.addEventListener('touchstart', handleClickOutside);
    return () => document.removeEventListener('touchstart', handleClickOutside);
  }, [isHovered]);

  const handleClick = (e: React.MouseEvent) => {
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (isTouch && !isHovered) {
      e.preventDefault();
      setIsHovered(true);
    }
  };

  return (
    <Link
      ref={cardRef}
      key={prod._id}
      href={`/products/${categorySlug}/${prod.slug}`}
      className={`${styles.productImageCard} ${isHovered ? styles.touchActive : ''}`}
      onClick={handleClick}
    >
      <div className={styles.productImageOnlyBox}>
        {prod.mediaUrls.length > 0 ? (
          prod.mediaUrls[0].endsWith('.mp4') ? (
            <div className={styles.productVideoPreview}>
              <span>Video Preview</span>
            </div>
          ) : (
            <Image
              src={prod.mediaUrls[0]}
              alt={prod.name}
              fill
              unoptimized
              sizes="(max-width: 640px) 50vw, (max-width: 900px) 50vw, 25vw"
              className={styles.productImageOnly}
            />
          )
        ) : (
          <div className={styles.productImagePlaceholder}>
            <span>No Image Available</span>
          </div>
        )}
      </div>
      <div className={styles.productNameBar}>
        <h3>{prod.name}</h3>
        <span aria-hidden="true">-&gt;</span>
      </div>
    </Link>
  );
}

export default function ProductInfiniteGrid({
  categorySlug,
  initialProducts,
  initialHasMore,
  initialTotalPages = 1,
  initialTotalProducts = 0,
  subcategories = [],
  initialSub = 'all',
  initialPage = 1,
}: Props) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(
    initialTotalPages > 1 ? initialTotalPages : initialHasMore ? 2 : 1
  );
  const [totalProducts, setTotalProducts] = useState(
    initialTotalProducts || initialProducts.length
  );
  const [loading, setLoading] = useState(false);
  const [activeSub, setActiveSub] = useState<string>(initialSub || 'all');
  const gridTopRef = useRef<HTMLDivElement | null>(null);

  // Sync state with props when Server Components refresh/revalidate
  useEffect(() => {
    setProducts(initialProducts);
    setPage(initialPage);
  }, [initialProducts, initialPage]);

  useEffect(() => {
    setTotalPages(initialTotalPages > 1 ? initialTotalPages : initialHasMore ? 2 : 1);
  }, [initialTotalPages, initialHasMore]);

  useEffect(() => {
    setTotalProducts(initialTotalProducts || initialProducts.length);
  }, [initialTotalProducts, initialProducts.length]);

  useEffect(() => {
    if (initialSub) {
      setActiveSub(initialSub);
    }
  }, [initialSub]);

  const handlePageChange = async (targetPage: number) => {
    if (targetPage === page || targetPage < 1 || targetPage > totalPages || loading) return;

    setLoading(true);
    try {
      const url = activeSub === 'all'
        ? `http://localhost:5001/api/public/categories/${categorySlug}/products?page=${targetPage}&limit=${PAGE_SIZE}`
        : `http://localhost:5001/api/public/categories/${categorySlug}/products?page=${targetPage}&limit=${PAGE_SIZE}&sub=${activeSub}`;

      const res = await fetch(getBackendUrl(url));
      const result = await res.json();

      if (res.ok && result.success) {
        setProducts(result.data);
        setPage(targetPage);
        window.history.replaceState(null, '', pageHref(targetPage));
        if (result.pagination?.totalPages) {
          setTotalPages(result.pagination.totalPages);
        }
        if (typeof result.pagination?.total === 'number') {
          setTotalProducts(result.pagination.total);
        }
        gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (error) {
      console.error('Error loading products page:', error);
    } finally {
      setLoading(false);
    }
  };

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (activeSub !== 'all') params.set('sub', activeSub);
    if (target > 1) params.set('page', String(target));
    const query = params.toString();
    return `/products/${categorySlug}${query ? `?${query}` : ''}`;
  };

  const getPageNumbers = (): (number | '...')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | '...')[] = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);

    if (start > 2) pages.push('...');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push('...');
    pages.push(totalPages);
    return pages;
  };

  const activeSubObj = subcategories.find((s) => s.slug === activeSub);

  return (
    <>
      {/* SUBCATEGORIES CARDS GRID VIEW (When activeSub === 'all') */}
      {activeSub === 'all' && subcategories.length > 0 && (
        <div style={{ marginBottom: '48px' }}>
          <div className={`${styles.grid} ${styles.categoryProductGrid}`}>
            {subcategories.map((sub) => (
              <Link
                key={sub._id}
                href={`/products/${categorySlug}?sub=${sub.slug}`}
                className={styles.productImageCard}
              >
                <div className={styles.productImageOnlyBox}>
                  {sub.imageUrl ? (
                    <Image
                      src={sub.imageUrl}
                      alt={sub.name}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 50vw, (max-width: 900px) 50vw, 25vw"
                      className={styles.productImageOnly}
                    />
                  ) : (
                    <div className={styles.productImagePlaceholder}>
                      <span>{sub.name}</span>
                    </div>
                  )}
                </div>
                <div className={styles.productNameBar}>
                  <div>
                    <h3>{sub.name}</h3>
                    {typeof sub.productCount === 'number' && (
                      <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 'normal' }}>
                        {sub.productCount} {sub.productCount === 1 ? 'Product' : 'Products'}
                      </span>
                    )}
                  </div>
                  <span aria-hidden="true">-&gt;</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCTS GRID VIEW (Only when a subcategory is selected OR if no subcategories exist) */}
      {(activeSub !== 'all' || subcategories.length === 0) && (
        <div ref={gridTopRef} style={{ scrollMarginTop: '100px' }}>
          {activeSub !== 'all' && (
            <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#0f172a' }}>
                  {activeSubObj ? activeSubObj.name : 'Products'}
                </h3>
                <p style={{ fontSize: '0.88rem', color: '#64748b', marginTop: '2px' }}>
                  Showing all products in {activeSubObj ? activeSubObj.name : 'subcategory'}
                </p>
              </div>
              <Link
                href={`/products/${categorySlug}`}
                className="btn btn-secondary"
                style={{ padding: '8px 16px', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
              >
                ← View All Subcategories
              </Link>
            </div>
          )}

          {products.length > 0 ? (
            <>
              <div className={`${styles.grid} ${styles.categoryProductGrid}`}>
                {products.map((prod) => (
                  <ProductCardItem key={prod._id} prod={prod} categorySlug={categorySlug} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Products pagination"
                  style={{
                    marginTop: '40px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <PageLink
                      href={pageHref(page - 1)}
                      target={page - 1}
                      onSelect={handlePageChange}
                      disabled={page <= 1 || loading}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: page <= 1 ? '#f8fafc' : '#ffffff',
                        color: page <= 1 ? '#94a3b8' : '#0f172a',
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        cursor: page <= 1 || loading ? 'not-allowed' : 'pointer',
                      }}
                    >
                      ← Prev
                    </PageLink>

                    {getPageNumbers().map((num, idx) =>
                      num === '...' ? (
                        <span
                          key={`ellipsis-${idx}`}
                          style={{ padding: '0 6px', color: '#64748b', fontWeight: 600 }}
                        >
                          ...
                        </span>
                      ) : (
                        <PageLink
                          key={num}
                          href={pageHref(num)}
                          target={num}
                          onSelect={handlePageChange}
                          disabled={loading}
                          current={num === page}
                          style={{
                            minWidth: '40px',
                            height: '40px',
                            padding: '0 10px',
                            borderRadius: '8px',
                            border: num === page ? '1px solid #0A8D93' : '1px solid #cbd5e1',
                            background: num === page ? '#0A8D93' : '#ffffff',
                            color: num === page ? '#ffffff' : '#0f172a',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            cursor: loading ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {num}
                        </PageLink>
                      )
                    )}

                    <PageLink
                      href={pageHref(page + 1)}
                      target={page + 1}
                      onSelect={handlePageChange}
                      disabled={page >= totalPages || loading}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: page >= totalPages ? '#f8fafc' : '#ffffff',
                        color: page >= totalPages ? '#94a3b8' : '#0f172a',
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        cursor: page >= totalPages || loading ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Next →
                    </PageLink>
                  </div>

                  <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
                    {loading
                      ? 'Loading page...'
                      : `Page ${page} of ${totalPages} (${totalProducts} products)`}
                  </p>
                </nav>
              )}
            </>
          ) : (
            <div className={styles.emptyState} style={{ padding: '40px 0' }}>
              <h3>No Products Found</h3>
              <p>There are no products listed under this subcategory yet.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
