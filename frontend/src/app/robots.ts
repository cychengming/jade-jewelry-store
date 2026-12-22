import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Intentionally do NOT list /admin here so bots cannot discover hidden admin paths.
  // Admin routes are excluded from indexing via X-Robots-Tag: noindex, nofollow headers.
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/checkout", "/orders/lookup", "/api/"],
    },
  };
}
