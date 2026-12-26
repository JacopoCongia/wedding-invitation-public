import { type ManagedInvitation } from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";

// The demo's wedding: made-up invitations and RSVPs, plus whatever this visitor
// changes. Everything stays in the visitor's browser.

interface DemoWedding {
  invitations: ManagedInvitation[];
  rsvps: Rsvp[];
}

const STORAGE_KEY = "demoRsvps";

const fakeInvitation = (
  id: string,
  label: string,
  maxGuests: number,
  createdAt: string,
  active = true,
): ManagedInvitation => ({
  id,
  label,
  maxGuests,
  active,
  createdAt: new Date(createdAt),
});

const FAKE_INVITATIONS: ManagedInvitation[] = [
  fakeInvitation("fake-1", "Famiglia Ferri", 4, "2026-01-05T10:00:00Z"),
  fakeInvitation("fake-2", "Tommaso (università)", 1, "2026-01-05T10:05:00Z"),
  fakeInvitation("fake-3", "Emily, Londra", 2, "2026-01-05T10:10:00Z"),
  fakeInvitation("fake-4", "Sara e Davide", 2, "2026-01-05T10:15:00Z"),
  fakeInvitation("fake-5", "Zia Carla e zio Piero", 2, "2026-01-06T09:00:00Z"),
  fakeInvitation("fake-6", "Coro di Giulia", 6, "2026-01-06T09:10:00Z", false),
];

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

const MADE_UP: DemoWedding = {
  invitations: FAKE_INVITATIONS,
  rsvps: FAKE_RSVPS,
};

// Used instead of browser storage once saving there has failed (blocked or
// full): the changes then last until the page is reloaded
let inMemory: DemoWedding | null = null;

export const readWedding = (): DemoWedding => {
  if (inMemory) return inMemory;
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return MADE_UP;
    const { invitations, rsvps }: DemoWedding = JSON.parse(text);
    // JSON has no dates, so they were saved as text
    return {
      invitations: invitations.map((invitation) => ({
        ...invitation,
        createdAt: new Date(invitation.createdAt),
      })),
      rsvps: rsvps.map((rsvp) => ({
        ...rsvp,
        submittedAt: new Date(rsvp.submittedAt),
      })),
    };
  } catch {
    // Damaged, blocked, or saved by an older version without invitations
    return MADE_UP;
  }
};

export const saveWedding = (wedding: DemoWedding): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wedding));
  } catch {
    inMemory = wedding;
  }
};
