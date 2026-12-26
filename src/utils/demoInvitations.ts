import {
  type InvitationDetails,
  type ManagedInvitation,
} from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";
import { readWedding, saveWedding } from "./demoStore";

// The demo's version of what the couple can do with invitations

export const fetchInvitations = async (): Promise<ManagedInvitation[]> =>
  readWedding().invitations;

export const createInvitation = async (
  _weddingId: string,
  inviteId: string,
  details: InvitationDetails,
): Promise<ManagedInvitation> => {
  const { invitations, rsvps } = readWedding();
  const invitation = {
    ...details,
    id: inviteId,
    active: true,
    createdAt: new Date(),
  };
  saveWedding({ invitations: [...invitations, invitation], rsvps });
  return invitation;
};

const change = (inviteId: string, changes: Partial<ManagedInvitation>) => {
  const { invitations, rsvps } = readWedding();
  saveWedding({
    invitations: invitations.map((invitation) =>
      invitation.id === inviteId ? { ...invitation, ...changes } : invitation,
    ),
    rsvps,
  });
};

export const updateInvitation = async (
  _weddingId: string,
  inviteId: string,
  { label, maxGuests }: InvitationDetails,
): Promise<void> => change(inviteId, { label, maxGuests });

export const setInvitationActive = async (
  _weddingId: string,
  inviteId: string,
  active: boolean,
): Promise<void> => change(inviteId, { active });

export const resetRsvp = async (
  _weddingId: string,
  rsvp: Rsvp,
): Promise<Rsvp | null> => {
  const { invitations, rsvps } = readWedding();
  const current = rsvps.find(({ id }) => id === rsvp.id);
  if (!current) return null;
  // Another tab may have reset it and sent a new one
  if (current.submittedAt.getTime() !== rsvp.submittedAt.getTime()) {
    return current;
  }
  saveWedding({ invitations, rsvps: rsvps.filter(({ id }) => id !== rsvp.id) });
  return null;
};
