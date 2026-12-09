import type { Metadata } from 'next';
import Shell from '@/components/console/Shell';
import './console.css';

export const metadata: Metadata = {
  title: 'Console · BricoWerx',
  description: 'Security, SEO, AEO, AI usage and uptime for every project.',
  robots: { index: false, follow: false },
};

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
