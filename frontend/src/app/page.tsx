import JsonLd from '@/components/JsonLd';
import { organizationSchema, pageMetadata, SITE_DESCRIPTION, websiteSchema } from '@/utils/seo';
import HomePage from './HomePage';

export const metadata = pageMetadata({
  title: 'Medico Valley | Medical Simulators & Simulation Centres',
  description: SITE_DESCRIPTION,
  path: '/',
});

export default function Page() {
  return (
    <>
      <JsonLd data={organizationSchema} />
      <JsonLd data={websiteSchema} />
      <HomePage />
    </>
  );
}
