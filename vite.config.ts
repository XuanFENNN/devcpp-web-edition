import { defineConfig } from "vite";
const headers = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};
export default defineConfig({
  server: {
    headers,
    watch: {
      ignored: [
        "**/playwright-report/**",
        "**/test-results/**",
        "**/tests/**",
        "**/docs/**",
        "**/.research/**",
        "**/artifacts/**",
      ],
    },
  },
  preview: { headers },
  worker: { format: "es" },
  build: { chunkSizeWarningLimit: 1500 },
});
