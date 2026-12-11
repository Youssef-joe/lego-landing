/** @type {import('next').NextConfig} */
const BUILDER_URL = (process.env.NEXT_PUBLIC_BUILDER_URL ?? 'https://builder.bricowerx.com').replace(/\/$/, '');

// Everything the site loads comes from itself, Google Fonts and Vercel
// (analytics, and the toolbar on preview deployments). Inline scripts stay
// allowed for Next's hydration data and the JSON-LD block.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://vercel.live",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://vercel.live",
  "font-src 'self' data: https://fonts.gstatic.com https://vercel.live",
  "img-src 'self' data: blob: https:",
  "media-src 'self'",
  "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com https://vercel.live wss://ws-us3.pusher.com",
  "frame-src https://vercel.live",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  'upgrade-insecure-requests',
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    // `next dev` needs eval for fast refresh; the policy is for real deployments.
    if (process.env.NODE_ENV !== 'production') return [];
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  async redirects() {
    // The Builder app moved to its own server; old links keep working.
    return [{ source: '/builder/app/:path*', destination: `${BUILDER_URL}/builder`, permanent: false }];
  },
};

export default nextConfig;
