import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // "npm run dev:emulators" runs the real version on this computer only
  const isLocalOnly =
    command === "serve" && (mode === "test" || mode === "emulators");

  // Without working invite links (#9) only the demo is usable, so stop here
  // rather than publish a site that can't work
  if (!isLocalOnly && loadEnv(mode, ".").VITE_DEMO_MODE !== "true") {
    throw new Error(
      "Set VITE_DEMO_MODE=true: in Netlify's environment variables, or in a local .env file (see .env.example).",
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
