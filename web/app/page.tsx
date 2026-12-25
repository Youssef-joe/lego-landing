import BrandMark from '@/components/BrandMark';
import Nav from '@/components/Nav';
import Hero from '@/components/Hero';
import McpRushBadge from '@/components/McpRushBadge';
import ProofStrip from '@/components/ProofStrip';
import Problem from '@/components/Problem';
import HowItWorks from '@/components/HowItWorks';
import AgencyBand from '@/components/AgencyBand';

import ForAI from '@/components/ForAI';
import Guard from '@/components/Guard';
import Faq from '@/components/Faq';

import Waitlist from '@/components/Waitlist';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';

export default function Page() {
  return (
    <>
      <BrandMark />
      <Nav />
      <main>
        <Hero />
        <ProofStrip />
        <Problem />
        <HowItWorks />
        <AgencyBand />
        <ForAI />
        <McpRushBadge />
        <Guard />
        <Faq />
        <Waitlist />
        <Footer />
      </main>
      {/* Scroll-reveal + step stagger observers, applied to the whole document */}
      <Reveal />
    </>
  );
}
