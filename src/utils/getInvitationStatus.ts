import {
  type InvitationStatus,
  type ManagedInvitation,
} from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";

// A revoked invitation counts as revoked even if it was answered, as it does
// for the guest who opens it
export const getInvitationStatus = (
  { active }: ManagedInvitation,
  rsvp?: Rsvp,
): InvitationStatus => {
  if (!active) return "revoked";
  return rsvp ? "answered" : "waiting";
};
