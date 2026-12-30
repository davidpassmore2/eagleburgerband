import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/admin/call-sheets",
        destination: "/admin/dispatch",
        permanent: false,
      },
      {
        source: "/admin/assets",
        destination: "/admin/inventory",
        permanent: false,
      },
      {
        source: "/admin/crm",
        destination: "/admin/contacts",
        permanent: false,
      },
      {
        source: "/admin/moderation",
        destination: "/admin/comments",
        permanent: false,
      },
      {
        source: "/admin/checkin",
        destination: "/portal/checkin",
        permanent: false,
      },
      {
        source: "/admin/attendance",
        destination: "/admin/gigs",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
