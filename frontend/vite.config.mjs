import { defineConfig } from "vite";

export default defineConfig({
  envPrefix: "REACT_APP_",
  server: {
    port: Number(process.env.PORT || 3000),
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:5000" },
  },
  build: { outDir: "build" },
});
