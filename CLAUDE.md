# CLAUDE.md

Wedding website (public demo): event info for guests, an RSVP form, and a dashboard for the couple to see responses. Bilingual (Italian default, English).

## Stack

- React 19 + TypeScript (strict) + Vite 7
- Styling: Tailwind CSS v4 via `@tailwindcss/vite` — **being replaced by CSS Modules** (see below)
- Data: Firebase (Firestore, Auth for the couple), or the visitor's own browser in demo mode
- Routing: `wouter` (tiny, enough for a few flat routes)
- Animations: `motion` (`motion/react`)
- Deployed on Netlify (`netlify.toml`, publishes `dist`, serves `index.html` for every address that isn't a file)

## Commands

- `npm run dev` — dev server
- `npm run dev:emulators` — the real (non-demo) version against local Firebase emulators, with made-up accounts and data (needs Java 25+)
- `npm run build` — type-check (`tsc -b`) + production build
- `npm run lint` — ESLint
- `npm test` — run all tests once (`npm run test:watch` re-runs them as you edit)
- `npm run test:rules` — test the Firestore security rules, data layer and login in the local emulators (needs Java 25+)
- Verify changes with lint, build and tests. CI (`.github/workflows/ci.yml`) runs all of these on every PR.

## Testing & validation

- Vitest + React Testing Library (jsdom). Tests sit next to the code as `*.test.ts(x)`; config is in `vite.config.ts`.
- Render components with `renderWithProviders` from `src/test/`. Tests run in English by default (`src/test/setup.ts`).
- Mock `src/utils/rsvps.ts`, `src/utils/invitations.ts` and `src/utils/content.ts` in component tests. Tests run in demo mode, so they never reach a real database.
- The Firestore data layer is tested against the emulator with the real rules, in `tests/firestore-rsvps.test.ts` (guests), `tests/firestore-content.test.ts` (the wedding's text) and `tests/firestore-invitations.test.ts` (couple). Lost connections are simulated there by replacing `fetch`.
- Every bug fix gets a regression test and every new feature gets tests.
- The login (`src/utils/firebaseAuth.ts`) is tested against both emulators in `tests/firebase-auth.test.ts`. Situations the emulator can't produce (no connection, too many attempts) are in `src/utils/firebaseAuth.test.ts`. Mock `src/utils/auth.ts` in component tests.
- Security rules live in `firestore.rules`, their tests in `tests/firestore-rules.test.ts`. Any rule change needs a test for what it allows and what it refuses.
- Planned (#17): RSVP data validated with one Zod schema (form + TypeScript type). The same limits must also be enforced in Firestore security rules: client-side checks can be bypassed.

## Structure

- `src/App.tsx` — the routes, with `AnimatePresence` for the transitions: `/` (start page, demo only), `/i/:inviteId` (guests), `/admin` (couple: straight to the dashboard in the demo, `AdminPage` otherwise), anything else is `NotFoundPage`
- `src/components/` — `LoginPage` (the demo's start page, no real auth), `GuestPage` (loads the invitation and, only if it's open or answered, the wedding's text; then shows the sections + `RSVP`, or a message), `AdminPage` (decides who sees the dashboard), `SignInForm`, `CouplePage` (loads the couple's data and shows two tabs: `RsvpDashboard` and `InvitationsTab`, with `InvitationForm`, `InvitationItem` and `Dialog`), `NotFoundPage`, `Header`, `Sidebar`, `Section`
- `src/contexts/` + `src/hooks/` — `LanguageProvider`/`useLanguage` and `MenuProvider`/`useMenu`
- `src/fonts/` — the fonts (WOFF2) and `fonts.css`, with their fallbacks. Fonts are always served from the site, never from Google (a test checks this). A new font needs its license in `public/licenses/`, and a preload in `index.html` only if the first screen uses it
- `src/translations/{it,en}.json` — all UI text, in groups one level deep. Never hardcode strings: add the key to **both** files and use `getTranslation("group.name")`
- `src/types/language.tsx` — `TranslationKey` comes from `en.json`, so a wrong key fails `npm run build`. Keep keys built from variables typed too (``getTranslation(`header.${id}`)`` with a typed `id`); never cast a key to `string`
- `src/utils/rsvps.ts` (guests, and the list of RSVPs), `src/utils/invitations.ts` (what the couple does with invitations) and `src/utils/content.ts` (the wedding's own text) — the only data access components may use. Each loads its demo or Firestore version (`demoRsvps.ts`/`firestoreRsvps.ts`, `demoInvitations.ts`/`firestoreInvitations.ts`, `demoContent.ts`/`firestoreContent.ts`). The demo's invitations and RSVPs are in `demoStore.ts`
- `src/utils/weddingText.ts` — checks what was typed in the Firebase console (anything missing or of the wrong type counts as missing) and picks a text in the page's language, or else in the other one. A section without any text is hidden, and so are its links
- The couple's changes either succeed or throw when they can't be confirmed, after checking what is stored now. All are safe to repeat: a new invitation keeps its ID until it's surely created, and `resetRsvp` deletes only the RSVP the couple saw, never a newer one
- For the couple, an invitation is answered when an RSVP with the same ID exists; the rules keep the `answered` mark in step
- In `src/`, always import Firestore from `firebase/firestore/lite`: it has no offline queue, so a failed RSVP is never sent later by surprise. When sending fails, `sendRsvp` reads the invitation again to find out whether the RSVP arrived anyway
- `src/utils/auth.ts` — the only login access components may use (`watchAccess`, `signIn`, `signOut`, `sendPasswordReset`). It loads `firebaseAuth.ts` on demand, so guests and the demo never download it
- `src/utils/site.ts` — `isDemoMode()` and `getWeddingId()`
- `src/utils/requiredSettings.ts` — the settings a real site can't be built without, checked in `vite.config.ts`
- `scripts/` — accounts and made-up data for the emulators
- `src/types/rsvp-form.tsx` — RSVP types, matching the shapes in `firestore.rules`

## Env vars

Listed in `.env.example`; real values go in `.env`, never committed.

- `VITE_DEMO_MODE=true` — demo mode. Without it, `npm run dev` and `npm run build` stop unless `VITE_WEDDING_ID` and every `VITE_FIREBASE_*` value are set, so a badly configured site is never published. `npm run dev:emulators` is exempt.
- Set it in Netlify's interface, not in `netlify.toml`: the file overrides the interface, so a real wedding site built from this repo would silently become a demo.
- `VITE_WEDDING_ID` — which wedding the site serves. Only for the Firestore version; the demo ignores it.
- `VITE_FIREBASE_*` — only for the Firestore version.
- `.env.emulators` is committed: it holds only made-up values for `npm run dev:emulators`, and must list every variable so nothing from `.env` leaks in.

## Target architecture (agreed, partly built)

Built: the security rules, the data layer, the demo, the routes, the couple's login, the guests' invite links, the Invitations tab and the wedding's text in Firestore. The rest is tracked as GitHub issues. Build toward this; don't reintroduce what it replaces.

- **One Firebase project**, for real weddings. The portfolio demo (`VITE_DEMO_MODE`) uses the same code but keeps fake data in the visitor's browser and never contacts Firebase. It keeps the "Guest View / Couple View" buttons. "Guest View" (`/i/demo`) always stays open, and each answer sent there gets its own invitation; every other demo link behaves like a real one, but only in that browser.
- **One site per wedding**: each wedding gets its own Netlify site from this repo, with its ID in `VITE_WEDDING_ID`. The ID isn't in the addresses, so invite links stay short.
- **Multi-wedding data model** in Firestore:
  - `weddings/{weddingId}` — `content`: `it` and `en`, each with `us`, `where_and_when`, `menu`, `gift` and `picture_alt`, plus `picture_url` and `picture_credit` (example in `README.md`). All optional and typed by hand in the Firebase console. Readable by anyone who knows the wedding ID, so no secrets
  - `…/admins/{uid}` — one document per admin, added in the Firebase console
  - `…/invitations/{inviteId}` — `maxGuests` (1–6), `active`, `answered`, `createdAt`. Guests can read this document, so nothing private goes in it
  - `…/invitationLabels/{inviteId}` — the couple's private label
  - `…/rsvps/{inviteId}` — one RSVP per invitation
- **Guests** get no account: one unguessable invite link each (`/i/:inviteId`). Guests type all their own details; nothing is prefilled.
- **RSVPs are locked once submitted**: guests can create, never read, update or delete. A used link still shows the wedding details, but only says it's been answered and never shows or hints at the submitted data. A revoked or unknown link shows only a message. The couple can reset an RSVP from the admin panel. Sending writes the RSVP and `answered: true` in one batch; resetting deletes the RSVP and sets `answered: false` in one batch. The rules refuse either half alone.
- **Security rules**: invitations can be read by ID but never listed; RSVP create only for an active invitation, within its seat limit, and only if none exists yet; admins read only their own wedding.
- **Couple** signs in with Firebase Auth, by email and password. No sign-up page: accounts and `admins` documents are created in the Firebase console, and public sign-up is switched off there. "Forgot your password?" makes Firebase send its own reset email. Admin panel = RSVP dashboard + Invitations tab (create, change label and seats, copy link, revoke and undo, reset RSVP). It doesn't edit wedding content.
- **Routing**: `/i/:inviteId` and `/admin`, with a Netlify rewrite of all paths to `index.html`.
- **Content**: UI strings stay in `src/translations/*.json`; wedding-specific text is in Firestore, and the demo's in `demoContent.ts`. The repo is public: never commit real wedding details or guest data.
- **No automated emails** to guests. Confirmation emails are backlog only.
- RSVPs include dietary restrictions (sensitive under GDPR): collect only what's needed. The form's privacy note (`guest_view.privacy_note`) was approved by the user: keep it true, and ask before changing it.

## Planned migrations

### Tailwind → CSS Modules
- The approach isn't decided yet. Don't start converting components or adding `.module.css` files on your own — plan the migration with the user first.
- Once Tailwind is fully gone, remove `tailwindcss`, `@tailwindcss/vite`, `prettier-plugin-tailwindcss`, `tailwind.config.js` and the `@import "tailwindcss"` line in `src/index.css`.

## Git & PRs

- Branches: `jacopocongia/<short-kebab-description>`. Never work directly on `main`.
- PR titles and descriptions: short and plain — a one-line title and a few bullets at most. No long explanations, no headings, no checklists.
- No Claude attribution in commits or PRs.
