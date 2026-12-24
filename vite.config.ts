import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { getMissingSettings } from "./src/utils/requiredSettings";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === "build" && mode === "emulators") {
    throw new Error("The emulator version only works on this computer.");
  }
  const isLocalOnly =
    command === "serve" && (mode === "test" || mode === "emulators");

  // Stop here rather than publish a site that can't work
  const missing = isLocalOnly ? [] : getMissingSettings(loadEnv(mode, "."));
  if (missing.length > 0) {
    throw new Error(
      `Missing settings: ${missing.join(", ")}. Set them for a real wedding site, or set only VITE_DEMO_MODE=true for the demo: in Netlify's environment variables, or in a local .env file (see .env.example).`,
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: "./src/test/setup.ts",
      restoreMocks: true,
      unstubEnvs: true,
      env: { VITE_DEMO_MODE: "true" }, // so no test can reach Firebase
    },
  };
});
