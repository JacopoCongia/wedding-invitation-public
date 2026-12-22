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

  const invitation = {
    maxGuests: 3,
    active: true,
    createdAt: serverTimestamp(),
  };
  await save("local-wedding/invitations/local-open-invitation", {
    ...invitation,
    answered: false,
  });
  await save("local-wedding/invitations/local-used-invitation", {
    ...invitation,
    answered: true,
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
Open /admin to sign in, or /i/local-open-invitation as a guest.
`);
