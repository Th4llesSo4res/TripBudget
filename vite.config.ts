import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import cover from "./api/airbnb.mjs";
function register(
  server: import("vite").ViteDevServer | import("vite").PreviewServer,
) {
  server.middlewares.use("/api/airbnb", cover);
}
export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: "airbnb-cover",
      configureServer: register,
      configurePreviewServer: register,
    },
  ],
});
