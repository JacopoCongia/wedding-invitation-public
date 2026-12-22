import { type FormState, type Rsvp } from "../types/rsvp-form";

// Both versions of the data layer (demo and Firestore) offer these functions
interface RsvpStore {
  fetchRsvps(weddingId: string): Promise<Rsvp[]>;
  sendRsvp(form: FormState, weddingId: string, inviteId: string): Promise<void>;
}

// Loaded on demand, so the demo never even downloads the Firebase code
const loadStore = (): Promise<RsvpStore> =>
  import.meta.env.VITE_DEMO_MODE === "true"
    ? import("./demoRsvps")
    : import("./firestoreRsvps");

export const fetchRsvps: RsvpStore["fetchRsvps"] = async (weddingId) =>
  (await loadStore()).fetchRsvps(weddingId);

export const sendRsvp: RsvpStore["sendRsvp"] = async (
  form,
  weddingId,
  inviteId,
) => (await loadStore()).sendRsvp(form, weddingId, inviteId);
