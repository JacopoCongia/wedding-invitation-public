import {
  collection,
  doc,
  getDocsFromServer,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { type FormState, type Rsvp } from "../types/rsvp-form";
import { db } from "./firebase";

// Only the wedding's own couple is allowed to do this (see firestore.rules)
export const fetchRsvps = async (weddingId: string): Promise<Rsvp[]> => {
  // Plain getDocs() would return an empty list when offline, not an error
  const snapshot = await getDocsFromServer(
    collection(db, "weddings", weddingId, "rsvps"),
  );
  return snapshot.docs.map((rsvp) => {
    const data = rsvp.data();
    return {
      ...(data as FormState),
      id: rsvp.id,
      submittedAt: data.submittedAt.toDate(),
    };
  });
};

// The RSVP and the invitation's "answered" mark are saved together or not at
// all; the security rules refuse either one alone
export const sendRsvp = async (
  form: FormState,
  weddingId: string,
  inviteId: string,
): Promise<void> => {
  const wedding = doc(db, "weddings", weddingId);
  const batch = writeBatch(db);
  batch.set(doc(wedding, "rsvps", inviteId), {
    ...form,
    submittedAt: serverTimestamp(),
  });
  batch.update(doc(wedding, "invitations", inviteId), { answered: true });
  await batch.commit();
};
