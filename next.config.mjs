/** @type {import('next').NextConfig} */
const backendUrl = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");

const nextConfig = {
  // Plain <img> tags are used for Unsplash placeholders, so no image domains are needed.

  // The browser only ever talks to this origin; Next forwards API calls to the NestJS backend,
  // so the backend's auth cookies are first-party.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${backendUrl}/api/v1/:path*` }];
  },

  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
