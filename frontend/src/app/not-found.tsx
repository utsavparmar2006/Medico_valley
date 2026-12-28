import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './products/products.module.css';

export const metadata: Metadata = {
  title: 'Page Not Found | Medico Valley',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className={styles.container}>
      <div className={styles.emptyState}>
        <h1>Page Not Found</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <Link
          href="/products"
          style={{
            display: 'inline-block',
            marginTop: '24px',
            padding: '12px 24px',
            borderRadius: '8px',
            background: '#0A8D93',
            color: '#ffffff',
            fontWeight: 600,
          }}
        >
          Browse Products
        </Link>
      </div>
    </div>
  );
}
