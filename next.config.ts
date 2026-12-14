import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Los vales de insumos ahora son los pedidos a Dirección, dentro de Inventario
  redirects() {
    return [
      { source: "/vales", destination: "/inventario/pedidos", permanent: true },
      { source: "/vales/:ruta*", destination: "/inventario/pedidos/:ruta*", permanent: true },
    ];
  },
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
