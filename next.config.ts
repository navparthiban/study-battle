import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In development, Next.js prints every server action's arguments, which
  // would put users' full study notes in the terminal log.
  logging: { serverFunctions: false },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
