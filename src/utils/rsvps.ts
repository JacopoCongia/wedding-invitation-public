import { type Invitation } from "../types/invitation";
import { type FormState, type Rsvp, type SendResult } from "../types/rsvp-form";

// Both versions of the data layer (demo and Firestore) offer these functions.
// They fail when the server can't be reached.
interface RsvpStore {
  fetchInvitation(weddingId: string, inviteId: string): Promise<Invitation>;
  fetchRsvps(weddingId: string): Promise<Rsvp[]>;
  sendRsvp(
    form: FormState,
    weddingId: string,
    inviteId: string,
  ): Promise<SendResult>;
}

// Loaded on demand, so the demo never even downloads the Firebase code
const loadStore = (): Promise<RsvpStore> =>
  import.meta.env.VITE_DEMO_MODE === "true"
    ? import("./demoRsvps")
    : import("./firestoreRsvps");

export const fetchInvitation: RsvpStore["fetchInvitation"] = async (
  weddingId,
  inviteId,
) => (await loadStore()).fetchInvitation(weddingId, inviteId);

export const fetchRsvps: RsvpStore["fetchRsvps"] = async (weddingId) =>
  (await loadStore()).fetchRsvps(weddingId);

export const sendRsvp: RsvpStore["sendRsvp"] = async (
  form,
  weddingId,
  inviteId,
) => (await loadStore()).sendRsvp(form, weddingId, inviteId);
