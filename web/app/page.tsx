import BrandMark from '@/components/BrandMark';
import Nav from '@/components/Nav';
import Hero from '@/components/Hero';
import McpRushBadge from '@/components/McpRushBadge';
import ProofStrip from '@/components/ProofStrip';
import Problem from '@/components/Problem';
import HowItWorks from '@/components/HowItWorks';

import Capture from '@/components/Capture';
import Piece from '@/components/Piece';
import ForAI from '@/components/ForAI';
import Inside from '@/components/Inside';
import Roadmap from '@/components/Roadmap';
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
        <McpRushBadge />
        <ProofStrip />
        <Problem />
        <HowItWorks />
        <Piece />
        <ForAI />
        <Guard />
        <Inside />
        <Roadmap />
        <Faq />
        <Waitlist />
        <Footer />
      </main>
      {/* Scroll-reveal + step stagger observers, applied to the whole document */}
      <Reveal />
    </>
  );
}
