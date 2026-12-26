import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const BACKEND = process.env.KNX_BACKEND_URL ?? "http://localhost:8000";
const BACKEND_PREFIXES = ["/mcp", "/rag", "/edge", "/agents", "/automation", "/guardrails", "/optimization", "/prompts", "/evals", "/market", "/health", "/auth", "/feedback"];

/** Dev only. /team/ and /guide/ are static pages that scripts/prerender.mjs writes at build time, and nginx and serve.py
 *  serve those files; the dev server has none, so it fell back to the SPA's home page. Regenerate and serve them here,
 *  with the fonts they take from the last build. */
function staticPages(): Plugin {
  const root = import.meta.dirname;
  return {
    name: "knx-static-pages",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (/^\/assets\/[\w-]+\.woff2$/.test(path) && existsSync(join(root, "dist", path))) {
          res.setHeader("Content-Type", "font/woff2");
          return res.end(readFileSync(join(root, "dist", path)));
        }
        if (!/^\/(team|guide)\/(bn\/)?$/.test(path)) return next();
        execFileSync(process.execPath, ["scripts/prerender.mjs"], { cwd: root });
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(readFileSync(join(root, "dist", path, "index.html")));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), staticPages()],
  server: {
    port: 5173,
    proxy: {
      ...Object.fromEntries(BACKEND_PREFIXES.map((prefix) => [prefix, { target: BACKEND, changeOrigin: true }])),
      "/api": { target: BACKEND, changeOrigin: true, rewrite: (path: string) => path.replace(/^\/api/, "") },
      "/ws": { target: BACKEND.replace("http", "ws"), ws: true },
    },
  },
});
