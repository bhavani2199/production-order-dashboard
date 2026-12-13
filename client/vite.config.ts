import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Reads .env, .env.local, etc. so the backend address can be changed without editing this file.
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_PROXY_TARGET || "http://localhost:3000";

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        // Lets you write '@/stores/orders.store' instead of '../../stores/orders.store'.
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      proxy: {
        // In `npm run dev`, any request starting with /api is forwarded to the
        // Express backend. The browser only ever talks to the Vite server, so
        // the frontend code never needs a hardcoded localhost:3000.
        "/api": {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
