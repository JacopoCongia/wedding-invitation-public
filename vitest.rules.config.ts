import { defineConfig } from "vitest/config";

// Security rules and Firestore data layer tests. They need the Firestore emulator: npm run test:rules
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/*.test.ts"],
    fileParallelism: false, // the files share one emulator and clear its data
  },
});
