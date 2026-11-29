import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// For GitHub Pages: if deploying as project site, set base to '/repo-name/'
// For user/organization site, leave base as '/'
// Can also be set via VITE_BASE_PATH environment variable
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 3030,
    open: true,
  },
  preview: {
    port: 4173,
    open: true,
  },
});
