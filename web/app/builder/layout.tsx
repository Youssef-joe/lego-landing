import type { CSSProperties } from 'react';

// The builder's fonts load from Google Fonts in the browser, not at build time:
// next/font/google crashes on Vercel when Google answers the build with
// extensionless font URLs ("Cannot read properties of null (reading '1')").
const FONTS_CSS =
  'https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900' +
  '&family=Fraunces:ital,wght@0,400;0,500;0,600;0,900;1,400;1,500;1,600;1,900' +
  '&family=JetBrains+Mono:wght@400;600;700&display=swap';

const fontVars = {
  '--font-brico-nunito': "'Nunito'",
  '--font-brico-fraunces': "'Fraunces'",
  '--font-brico-mono': "'JetBrains Mono'",
} as CSSProperties;

export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={fontVars} className="min-h-screen bg-brico-paper font-sans text-brico-ink antialiased">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={FONTS_CSS} precedence="default" />
      {children}
    </div>
  );
}
