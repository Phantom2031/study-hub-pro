import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  vite: {
    preview: {
      host: true,
      allowedHosts: ["study-hub-pro-y4gc.onrender.com"]
    }
  }
});
