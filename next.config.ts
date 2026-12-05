import type { NextConfig } from 'next';

const configuredApiOrigin = (() => {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === 'production' ? 'https://api.liorandb.com' : 'http://localhost:5000');
  try {
    const origin = new URL(value).origin;
    const hostname = new URL(origin).hostname.toLowerCase();
    if (process.env.NODE_ENV === 'production' && ['localhost', '127.0.0.1', '::1'].includes(hostname)) {
      return 'https://api.liorandb.com';
    }
    return origin;
  } catch {
    return process.env.NODE_ENV === 'production' ? 'https://api.liorandb.com' : "'self'";
  }
})();

const nextConfig: NextConfig = {
  // Vercel's Next 16.3 build adapter currently conflicts with standalone
  // tracing. Keep standalone output for Docker/self-hosting, while allowing
  // Vercel to use its native build output and onBuildComplete integration.
  output: process.env.VERCEL === '1' ? undefined : 'standalone',
  serverExternalPackages: ['@liorandb/driver'],
  experimental: {},
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://*.razorpay.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https://*.razorpay.com https://razorpay.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              `connect-src 'self' ${configuredApiOrigin} https://api.razorpay.com https://lumberjack.razorpay.com https://lumberjack-cx.razorpay.com https://*.razorpay.com`,
              "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com",
              "child-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
