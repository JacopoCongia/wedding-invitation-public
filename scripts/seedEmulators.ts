import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  doc,
  serverTimestamp,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import { createAccount } from "./emulatorAccounts.ts";

// Made-up data for "npm run dev:emulators". It's gone when the emulators stop.

const PASSWORD = "local-only";

await createAccount("couple", "couple@example.com", PASSWORD);
await createAccount("other-couple", "other-couple@example.com", PASSWORD);
await createAccount("nobody", "nobody@example.com", PASSWORD);

const env = await initializeTestEnvironment({ projectId: "demo-wedding" });
await env.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore() as unknown as Firestore;
  const save = (path: string, data: object) =>
    setDoc(doc(db, `weddings/${path}`), data);

  await save("local-wedding/admins/couple", {});
  await save("another-wedding/admins/other-couple", {});

  const saveInvitation = async (
    inviteId: string,
    label: string,
    changes: object = {},
  ) => {
    await save(`local-wedding/invitations/${inviteId}`, {
      maxGuests: 3,
      active: true,
      answered: false,
      createdAt: serverTimestamp(),
      ...changes,
    });
    await save(`local-wedding/invitationLabels/${inviteId}`, { label });
  };
  await saveInvitation("local-open-invitation", "Zia Carla e famiglia");
  await saveInvitation("local-single-invitation", "Tommaso (università)", {
    maxGuests: 1,
  });
  await saveInvitation("local-used-invitation", "Famiglia Ferri", {
    answered: true,
  });
  await saveInvitation("local-revoked-invitation", "Coro di Giulia", {
    active: false,
  });
  await save("local-wedding/rsvps/local-used-invitation", {
    firstName: "Marta",
    lastName: "Ferri",
    email: "marta.ferri@example.com",
    attendance: true,
    menu: "regular",
    dietaryRestrictions: "",
    plusOnes: [],
    submittedAt: serverTimestamp(),
  });
});
await env.cleanup();

console.log(`
Local accounts, all with the password "${PASSWORD}":
  couple@example.com        admin of this wedding
  other-couple@example.com  admin of another wedding
  nobody@example.com        not an admin

Links (if Vite picks another port below, use that one):
  http://localhost:5173/admin                       the couple's sign-in
  http://localhost:5173/i/local-open-invitation     open, up to 3 people
  http://localhost:5173/i/local-single-invitation   open, one person
  http://localhost:5173/i/local-used-invitation     already answered
  http://localhost:5173/i/local-revoked-invitation  revoked
`);
