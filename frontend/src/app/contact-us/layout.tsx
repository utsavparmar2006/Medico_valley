import { pageMetadata } from '@/utils/seo';

export const metadata = pageMetadata({
  title: 'Contact Us | Medico Valley',
  description:
    'Contact Medico Valley for medical simulators, task trainers, anatomy models or planning support for your skills lab and simulation centre.',
  path: '/contact-us',
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
