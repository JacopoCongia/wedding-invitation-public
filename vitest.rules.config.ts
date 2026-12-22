import { defineConfig } from "vitest/config";

// Security rules tests. They need the Firestore emulator: npm run test:rules
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/firestore-rules.test.ts"],
  },
});
