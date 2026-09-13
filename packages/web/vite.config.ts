import path from "path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const root = path.dirname(fileURLToPath(import.meta.url))
const api = process.env.AMAIL_API || "http://127.0.0.1:3010"
const reactRoot = path.resolve(root, "node_modules/react")
const reactDomRoot = path.resolve(root, "node_modules/react-dom")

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
