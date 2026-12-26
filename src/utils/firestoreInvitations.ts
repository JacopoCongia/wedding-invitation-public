import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from "firebase/firestore/lite";
import {
  type InvitationDetails,
  type ManagedInvitation,
} from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";
import { db } from "./firebase";
import { toRsvp } from "./firestoreRsvps";
import { withTimeout } from "./withTimeout";

// Only the wedding's own couple is allowed to do any of this (see
// firestore.rules). A change that seems to fail may have arrived even so, with
// only the server's reply lost, so each one then checks what is stored now.

// Labels are kept apart, because guests can read their own invitation
const getRefs = (weddingId: string, inviteId: string) => {
  const wedding = doc(db, "weddings", weddingId);
  return {
    invitation: doc(wedding, "invitations", inviteId),
    label: doc(wedding, "invitationLabels", inviteId),
    rsvp: doc(wedding, "rsvps", inviteId),
  };
};

const toInvitation = (
  id: string,
  data: DocumentData,
  labelData?: DocumentData,
): ManagedInvitation => ({
  id,
  label: labelData?.label ?? "",
  maxGuests: data.maxGuests,
  active: data.active,
  createdAt: data.createdAt.toDate(),
});

const readInvitation = async (
  weddingId: string,
  inviteId: string,
): Promise<ManagedInvitation | null> => {
  const refs = getRefs(weddingId, inviteId);
  const [invitation, label] = await withTimeout(
    Promise.all([getDoc(refs.invitation), getDoc(refs.label)]),
  );
  const data = invitation.data();
  return data ? toInvitation(inviteId, data, label.data()) : null;
};

const hasDetails = (
  invitation: ManagedInvitation,
  { label, maxGuests }: InvitationDetails,
) => invitation.label === label && invitation.maxGuests === maxGuests;

export const fetchInvitations = async (
  weddingId: string,
): Promise<ManagedInvitation[]> => {
  const wedding = doc(db, "weddings", weddingId);
  const [invitations, labels] = await withTimeout(
    Promise.all([
      getDocs(collection(wedding, "invitations")),
      getDocs(collection(wedding, "invitationLabels")),
    ]),
  );
  const labelsById = new Map(labels.docs.map((label) => [label.id, label]));
  return invitations.docs.map((invitation) =>
    toInvitation(
      invitation.id,
      invitation.data(),
      labelsById.get(invitation.id)?.data(),
    ),
  );
};

export const createInvitation = async (
  weddingId: string,
  inviteId: string,
  details: InvitationDetails,
): Promise<ManagedInvitation> => {
  const { label, maxGuests } = details;
  const refs = getRefs(weddingId, inviteId);
  const batch = writeBatch(db);
  batch.set(refs.invitation, {
    maxGuests,
    active: true,
    answered: false,
    createdAt: serverTimestamp(),
  });
  batch.set(refs.label, { label });

  try {
    await withTimeout(batch.commit());
    return { ...details, id: inviteId, active: true, createdAt: new Date() };
  } catch (err) {
    console.error("Failed to create the invitation:", err);
    const existing = await readInvitation(weddingId, inviteId);
    if (!existing) throw err;
    // An earlier try arrived. The couple may have corrected the details since.
    if (!hasDetails(existing, details)) {
      await updateInvitation(weddingId, inviteId, details);
    }
    return { ...existing, ...details };
  }
};

export const updateInvitation = async (
  weddingId: string,
  inviteId: string,
  details: InvitationDetails,
): Promise<void> => {
  const { label, maxGuests } = details;
  const refs = getRefs(weddingId, inviteId);
  const batch = writeBatch(db);
  batch.update(refs.invitation, { maxGuests });
  batch.set(refs.label, { label });

  try {
    await withTimeout(batch.commit());
  } catch (err) {
    console.error("Failed to change the invitation:", err);
    const current = await readInvitation(weddingId, inviteId);
    if (!current || !hasDetails(current, details)) throw err;
  }
};

export const setInvitationActive = async (
  weddingId: string,
  inviteId: string,
  active: boolean,
): Promise<void> => {
  const { invitation } = getRefs(weddingId, inviteId);
  try {
    await withTimeout(updateDoc(invitation, { active }));
  } catch (err) {
    console.error("Failed to revoke or restore the invitation:", err);
    const current = await withTimeout(getDoc(invitation));
    if (current.data()?.active !== active) throw err;
  }
};

export const resetRsvp = async (
  weddingId: string,
  rsvp: Rsvp,
): Promise<Rsvp | null> => {
  const refs = getRefs(weddingId, rsvp.id);
  const isSameRsvp = (stored: Rsvp) =>
    stored.submittedAt.getTime() === rsvp.submittedAt.getTime();

  try {
    return await withTimeout(
      // The transaction makes sure that no other RSVP can take this one's
      // place between checking and deleting. One attempt only: repeating it is
      // up to the couple.
      runTransaction(
        db,
        async (transaction) => {
          const stored = await withTimeout(transaction.get(refs.rsvp));
          if (!stored.exists()) return null; // already reset
          const current = toRsvp(stored);
          if (!isSameRsvp(current)) return current;
          transaction.delete(refs.rsvp);
          transaction.update(refs.invitation, { answered: false });
          return null;
        },
        { maxAttempts: 1 },
      ),
    );
  } catch (err) {
    console.error("Failed to reset the RSVP:", err);
    const stored = await withTimeout(getDoc(refs.rsvp));
    if (!stored.exists()) return null;
    const current = toRsvp(stored);
    if (isSameRsvp(current)) throw err;
    return current;
  }
};
