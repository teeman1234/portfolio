import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    open: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("vite/preload-helper.js")) return "react-vendor";

          const normalizedId = id.replace(/\\/g, "/");
          const nodeModulesIndex = normalizedId.lastIndexOf("/node_modules/");
          if (nodeModulesIndex === -1) return;

          const packagePath = normalizedId.slice(nodeModulesIndex + "/node_modules/".length);
          const pathParts = packagePath.split("/");
          const packageName = pathParts[0].startsWith("@")
            ? pathParts.slice(0, 2).join("/")
            : pathParts[0];

          if (packageName === "world-atlas") return "world-data-vendor";

          if (packageName === "three") {
            const modulePath = pathParts.slice(1).join("/");
            return modulePath.startsWith("addons/") || modulePath.startsWith("examples/jsm/")
              ? "three-addons-vendor"
              : "three-vendor";
          }

          if (packageName === "three-stdlib") return "three-stdlib-vendor";

          if (packageName.startsWith("@react-three/")) {
            return "react-three-vendor";
          }

          if (
            packageName === "react" ||
            packageName === "react-dom" ||
            packageName === "react-router" ||
            packageName === "react-router-dom" ||
            packageName === "@remix-run/router" ||
            packageName === "scheduler"
          ) {
            return "react-vendor";
          }
        },
      },
    },
  },
});
