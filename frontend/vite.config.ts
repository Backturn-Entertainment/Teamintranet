import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Erlaubt einen abweichenden Backend-Port, ohne die Proxy-Konfiguration zu ändern.
const apiTarget = process.env.VITE_API_TARGET ?? "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  base: "/Teamintranet",
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: false
      },
      "/uploads": {
        target: apiTarget,
        changeOrigin: false
      }
    }
  },
  build: {
    outDir: "dist",
    sourcemap: false
  }
});
