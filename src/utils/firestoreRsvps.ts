import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
  type QueryDocumentSnapshot,
} from "firebase/firestore/lite";
import { type Invitation } from "../types/invitation";
import { type FormState, type Rsvp, type SendResult } from "../types/rsvp-form";
import { db } from "./firebase";
import { withTimeout } from "./withTimeout";

// Firestore reports an error for IDs it can't store, such as "a/b" or "__a__".
// For a guest, those are just wrong links.
const isPossibleId = (inviteId: string) =>
  /^[\w-]+$/.test(inviteId) && !/^__.*__$/.test(inviteId);

export const fetchInvitation = async (
  weddingId: string,
  inviteId: string,
): Promise<Invitation> => {
  if (!isPossibleId(inviteId)) return { status: "not_found" };

  const invitation = await withTimeout(
    getDoc(doc(db, "weddings", weddingId, "invitations", inviteId)),
  );
  const data = invitation.data();
  if (!data) return { status: "not_found" };
  if (!data.active) return { status: "revoked" };
  if (data.answered) return { status: "answered" };
  return { status: "open", maxGuests: data.maxGuests };
};

export const toRsvp = (rsvp: QueryDocumentSnapshot): Rsvp => {
  const data = rsvp.data();
  return {
    ...(data as FormState),
    id: rsvp.id,
    submittedAt: data.submittedAt.toDate(),
  };
};

// Only the wedding's own couple is allowed to do this (see firestore.rules)
export const fetchRsvps = async (weddingId: string): Promise<Rsvp[]> => {
  const snapshot = await withTimeout(
    getDocs(collection(db, "weddings", weddingId, "rsvps")),
  );
  return snapshot.docs.map(toRsvp);
};

// The RSVP and the invitation's "answered" mark are saved together or not at
// all; the security rules refuse either one alone
export const sendRsvp = async (
  form: FormState,
  weddingId: string,
  inviteId: string,
): Promise<SendResult> => {
  const wedding = doc(db, "weddings", weddingId);
  const batch = writeBatch(db);
  batch.set(doc(wedding, "rsvps", inviteId), {
    ...form,
    submittedAt: serverTimestamp(),
  });
  batch.update(doc(wedding, "invitations", inviteId), { answered: true });

  try {
    await withTimeout(batch.commit());
    return { status: "sent" };
  } catch (err) {
    // The RSVP may have arrived even so, with only the server's reply lost. Or
    // the invitation was answered or revoked meanwhile. Its current state tells.
    console.error("Failed to send the RSVP:", err);
    return fetchInvitation(weddingId, inviteId);
  }
};
