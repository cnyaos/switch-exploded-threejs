import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  // Reference PBR extraction artifacts live under public/ for the sculpt audit,
  // but the runtime builds its lightweight material textures procedurally.
  publicDir: false,
  plugins: [react()]
});
