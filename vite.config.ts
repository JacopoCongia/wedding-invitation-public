import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Without invite links and the couple's login (#7, #8, #9) only the demo is
  // usable, so stop here rather than publish a site that can't work
  if (mode !== "test" && loadEnv(mode, ".").VITE_DEMO_MODE !== "true") {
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
