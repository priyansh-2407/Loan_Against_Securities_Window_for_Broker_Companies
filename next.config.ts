import type { NextConfig } from "next";

/**
 * The app has no server: every page is static and state lives in the browser. `next build` writes
 * plain files to out/, which GitHub Pages hosts (see .github/workflows/pages.yml).
 * PAGES_BASE_PATH is set only there, because the site lives under /<repository name>/.
 */
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.PAGES_BASE_PATH || undefined,
  // Pages are written as folder/index.html, so moving back to the home page stays instant on GitHub Pages.
  trailingSlash: true,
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
