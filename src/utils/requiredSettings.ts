// Environment variables a real wedding site can't work without. Used by
// vite.config.ts, so that a build stops instead of publishing a broken site.
const REQUIRED_SETTINGS = [
  "VITE_WEDDING_ID",
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_APP_ID",
];

export const getMissingSettings = (
  settings: Record<string, string | undefined>,
): string[] =>
  settings.VITE_DEMO_MODE === "true"
    ? [] // the demo needs nothing else
    : REQUIRED_SETTINGS.filter((name) => !settings[name]?.trim());
