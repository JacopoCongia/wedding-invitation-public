import { type Invitation } from "../types/invitation";
import { type FormState, type Rsvp, type SendResult } from "../types/rsvp-form";

// The demo's data layer: made-up RSVPs, plus the ones this visitor sends.
// Everything stays in the visitor's browser.

const STORAGE_KEY = "demoRsvps";

const FAKE_RSVPS: Rsvp[] = [
  {
    id: "fake-1",
    firstName: "Marta",
    lastName: "Ferri",
    email: "marta.ferri@example.com",
    attendance: true,
    menu: "regular",
    dietaryRestrictions: "",
    plusOnes: [
      {
        firstName: "Paolo",
        lastName: "Ferri",
        menu: "regular",
        dietaryRestrictions: "",
      },
      {
        firstName: "Nina",
        lastName: "Ferri",
        menu: "vegetarian",
        dietaryRestrictions: "",
      },
    ],
    submittedAt: new Date("2026-01-12T18:30:00Z"),
  },
  {
    id: "fake-2",
    firstName: "Tommaso",
    lastName: "Galli",
    email: "tommaso.galli@example.com",
    attendance: true,
    menu: "vegetarian",
    dietaryRestrictions: "Lattosio",
    plusOnes: [],
    submittedAt: new Date("2026-01-15T09:10:00Z"),
  },
  {
    id: "fake-3",
    firstName: "Emily",
    lastName: "Carter",
    email: "emily.carter@example.com",
    attendance: false,
    menu: "",
    dietaryRestrictions: "",
    plusOnes: [],
    submittedAt: new Date("2026-01-20T21:45:00Z"),
  },
  {
    id: "fake-4",
    firstName: "Sara",
    lastName: "Conti",
    email: "sara.conti@example.com",
    attendance: true,
    menu: "regular",
    dietaryRestrictions: "",
    plusOnes: [
      {
        firstName: "Davide",
        lastName: "Moretti",
        menu: "regular",
        dietaryRestrictions: "Arachidi",
      },
    ],
    submittedAt: new Date("2026-02-03T12:00:00Z"),
  },
];

// Used instead of browser storage once saving there has failed (blocked or
// full): the RSVPs then last until the page is reloaded
let sentInMemory: Rsvp[] | null = null;

const readSent = (): Rsvp[] => {
  if (sentInMemory) return sentInMemory;
  try {
    const saved: Rsvp[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    // JSON has no dates, so they were saved as text
    return saved.map((rsvp) => ({
      ...rsvp,
      submittedAt: new Date(rsvp.submittedAt),
    }));
  } catch {
    return [];
  }
};

// Always open, so visitors can try the form more than once
export const fetchInvitation = async (): Promise<Invitation> => ({
  status: "open",
  maxGuests: 6,
});

export const fetchRsvps = async (): Promise<Rsvp[]> => [
  ...FAKE_RSVPS,
  ...readSent(),
];

export const sendRsvp = async (form: FormState): Promise<SendResult> => {
  const submittedAt = new Date();
  const sent = [
    ...readSent(),
    { ...form, id: `sent-${submittedAt.getTime()}`, submittedAt },
  ];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sent));
  } catch {
    sentInMemory = sent;
  }
  return { status: "sent" };
};
