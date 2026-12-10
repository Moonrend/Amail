import path from "path"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const root = path.dirname(fileURLToPath(import.meta.url))
const api = process.env.AMAIL_API || "http://127.0.0.1:3010"
const require = createRequire(import.meta.url)
// Resolve from this package so the alias works with both hoisted and nested installs.
const reactRoot = path.dirname(require.resolve("react/package.json"))
const reactDomRoot = path.dirname(require.resolve("react-dom/package.json"))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(root, "./src"),
      react: reactRoot,
      "react-dom": reactDomRoot,
    },
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom"],
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": api,
      "/emails": api,
      "/health": api,
    },
  },
})
