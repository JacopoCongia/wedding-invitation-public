import {
  type InvitationDetails,
  type ManagedInvitation,
} from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";

// What the couple can do with invitations. Both versions (demo and Firestore)
// offer these functions. They fail when a change can't be confirmed, and are
// safe to try again: repeating a change that did arrive does nothing.
interface InvitationStore {
  fetchInvitations(weddingId: string): Promise<ManagedInvitation[]>;
  // Trying again with the same ID never creates a second invitation
  createInvitation(
    weddingId: string,
    inviteId: string,
    details: InvitationDetails,
  ): Promise<ManagedInvitation>;
  updateInvitation(
    weddingId: string,
    inviteId: string,
    details: InvitationDetails,
  ): Promise<void>;
  // Revokes an invitation, or undoes that
  setInvitationActive(
    weddingId: string,
    inviteId: string,
    active: boolean,
  ): Promise<void>;
  // Deletes exactly this RSVP and reopens its invitation. If the invitation
  // has a newer RSVP, deletes nothing and returns the newer one.
  resetRsvp(weddingId: string, rsvp: Rsvp): Promise<Rsvp | null>;
}

// Loaded on demand, so the demo never even downloads the Firebase code
const loadStore = (): Promise<InvitationStore> =>
  import.meta.env.VITE_DEMO_MODE === "true"
    ? import("./demoInvitations")
    : import("./firestoreInvitations");

// Whoever knows an invitation's ID can answer it, so it must be impossible to
// guess: random, and never made from the label
export const createInviteId = (): string => crypto.randomUUID();

export const getInviteLink = (inviteId: string): string =>
  `${window.location.origin}/i/${inviteId}`;

export const fetchInvitations: InvitationStore["fetchInvitations"] = async (
  ...args
) => (await loadStore()).fetchInvitations(...args);

export const createInvitation: InvitationStore["createInvitation"] = async (
  ...args
) => (await loadStore()).createInvitation(...args);

export const updateInvitation: InvitationStore["updateInvitation"] = async (
  ...args
) => (await loadStore()).updateInvitation(...args);

export const setInvitationActive: InvitationStore["setInvitationActive"] =
  async (...args) => (await loadStore()).setInvitationActive(...args);

export const resetRsvp: InvitationStore["resetRsvp"] = async (...args) =>
  (await loadStore()).resetRsvp(...args);
