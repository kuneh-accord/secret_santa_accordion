import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps the build portable: it works from localhost, a sub-folder, or any static host.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
