import { type WeddingContent } from "../types/content";

// Both versions (demo and Firestore) offer this function. It fails when the
// server can't be reached.
interface ContentStore {
  fetchContent(weddingId: string): Promise<WeddingContent>;
}

// Loaded on demand, so a real site never contains the made-up couple's text
const loadStore = (): Promise<ContentStore> =>
  import.meta.env.VITE_DEMO_MODE === "true"
    ? import("./demoContent")
    : import("./firestoreContent");

// The wedding's own text: who, where, when, menu, gifts
export const fetchContent: ContentStore["fetchContent"] = async (weddingId) =>
  (await loadStore()).fetchContent(weddingId);
