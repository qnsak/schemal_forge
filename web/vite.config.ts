import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? "http://localhost:5091"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/health": {
        target: apiProxyTarget,
      },
      "/mock": {
        target: apiProxyTarget,
      },
      "/admin": {
        target: apiProxyTarget,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
