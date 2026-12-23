import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  let env = {};
  try {
    env = loadEnv(mode, process.cwd(), "");
  } catch {
    // .env may be missing or unreadable (e.g. no permissions) – fall back to process.env only
  }
  const port = process.env.VITE_PORT ? Number(process.env.VITE_PORT) : env.VITE_PORT ? Number(env.VITE_PORT) : 3000;
  const apiTarget = process.env.VITE_API_PROXY_TARGET || env.VITE_API_PROXY_TARGET || "http://127.0.0.1:3001";

  return {
    plugins: [react()],
    server: {
      port,
      proxy: {
        "/api": apiTarget
      }
    }
  };
});
