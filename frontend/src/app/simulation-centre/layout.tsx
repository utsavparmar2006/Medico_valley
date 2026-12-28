import { pageMetadata } from '@/utils/seo';

export const metadata = pageMetadata({
  title: 'Simulation Centre Planning & Design | Medico Valley',
  description:
    'Plan and design a simulation centre around your curriculum, clinical workflows and budget with Medico Valley’s planning and design expertise.',
  path: '/simulation-centre',
});

export default function SimulationCentreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
