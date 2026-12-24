import { type Invitation } from "./invitation";

export interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  attendance: boolean | null;
  menu: string;
  dietaryRestrictions: string;
  plusOnes: PlusOne[];
}

interface PlusOne {
  firstName: string;
  lastName: string;
  menu: string;
  dietaryRestrictions: string;
}

// An RSVP that has been sent, as shown in the couple's dashboard
export interface Rsvp extends FormState {
  id: string;
  submittedAt: Date;
}

// What became of an RSVP: sent, or else how the invitation is now
export type SendResult = { status: "sent" } | Invitation;
