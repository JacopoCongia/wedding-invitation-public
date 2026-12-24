// What a guest's invite link leads to
export type Invitation =
  | { status: "open"; maxGuests: number } // maxGuests includes the guest
  | { status: "answered" | "revoked" | "not_found" };
