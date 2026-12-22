// What kind of site this is, set by environment variables (see .env.example)

export const isDemoMode = (): boolean =>
  import.meta.env.VITE_DEMO_MODE === "true";

// Each site serves one wedding, so its ID isn't part of the page addresses
export const getWeddingId = (): string =>
  isDemoMode() ? "demo" : import.meta.env.VITE_WEDDING_ID;
