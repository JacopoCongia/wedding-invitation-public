// What a guest's invite link leads to
export type Invitation =
  | { status: "open"; maxGuests: number } // maxGuests includes the guest
  | { status: "answered" | "revoked" | "not_found" };

// What the couple chooses for an invitation
export interface InvitationDetails {
  label: string; // the couple's private note about who it's for
  maxGuests: number;
}

// An invitation as the couple sees it. It has been answered when there is an
// RSVP with the same ID.
export interface ManagedInvitation extends InvitationDetails {
  id: string;
  active: boolean;
  createdAt: Date;
}

export type InvitationStatus = "waiting" | "answered" | "revoked";
