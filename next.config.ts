import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { cpus: 2 },
  async redirects() {
    const previousRoutes = [
      "albumes/:path*",
      "colecciones/:path*",
      "favoritos",
      "lugares",
      "linea-del-tiempo",
    ].map((path) => ({
      source: `/${path}`,
      destination: "/constelaciones",
      permanent: false,
    }));
    return [
      ...previousRoutes,
      {
        source: "/constelaciones/:constellationId/linea-del-tiempo",
        destination: "/constelaciones/:constellationId/recuerdos",
        permanent: false,
      },
      {
        source: "/constelaciones/:constellationId/lugares",
        destination: "/constelaciones/:constellationId",
        permanent: false,
      },
      {
        source: "/constelaciones/:constellationId/colecciones/:groupPath*",
        destination: "/constelaciones/:constellationId/albumes/:groupPath*",
        permanent: false,
      },
    ];
  },
};
export default config;
