import { type Invitation } from "../types/invitation";
import { type FormState, type Rsvp, type SendResult } from "../types/rsvp-form";
import { readWedding, saveWedding } from "./demoStore";

// The demo's version of the guests' side

// The start page's "Guest View" opens /i/demo. It's always open, so visitors
// can try the form more than once.
const START_PAGE_INVITE = "demo";
const START_PAGE_SEATS = 6;

export const fetchInvitation = async (
  _weddingId: string,
  inviteId: string,
): Promise<Invitation> => {
  if (inviteId === START_PAGE_INVITE) {
    return { status: "open", maxGuests: START_PAGE_SEATS };
  }
  const { invitations, rsvps } = readWedding();
  const invitation = invitations.find(({ id }) => id === inviteId);
  if (!invitation) return { status: "not_found" };
  if (!invitation.active) return { status: "revoked" };
  if (rsvps.some(({ id }) => id === inviteId)) return { status: "answered" };
  return { status: "open", maxGuests: invitation.maxGuests };
};

export const fetchRsvps = async (): Promise<Rsvp[]> => readWedding().rsvps;

export const sendRsvp = async (
  form: FormState,
  weddingId: string,
  inviteId: string,
): Promise<SendResult> => {
  const current = await fetchInvitation(weddingId, inviteId);
  if (
    current.status !== "open" ||
    form.plusOnes.length + 1 > current.maxGuests
  ) {
    return current;
  }

  const { invitations, rsvps } = readWedding();
  const submittedAt = new Date();
  if (inviteId !== START_PAGE_INVITE) {
    const sent = { ...form, id: inviteId, submittedAt };
    saveWedding({ invitations, rsvps: [...rsvps, sent] });
    return { status: "sent" };
  }

  // Each answer from the start page gets an invitation of its own, so the
  // couple's page can treat it like any other
  const invitation = {
    id: crypto.randomUUID(),
    label: `Demo: ${form.firstName} ${form.lastName}`.slice(0, 100),
    maxGuests: START_PAGE_SEATS,
    active: true,
    createdAt: submittedAt,
  };
  saveWedding({
    invitations: [...invitations, invitation],
    rsvps: [...rsvps, { ...form, id: invitation.id, submittedAt }],
  });
  return { status: "sent" };
};
