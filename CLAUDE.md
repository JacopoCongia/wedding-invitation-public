# CLAUDE.md

Wedding website (public demo): event info for guests, an RSVP form, and a dashboard for the couple to see responses. Bilingual (Italian default, English).

## Stack

- React 19 + TypeScript (strict) + Vite 7
- Styling: Tailwind CSS v4 via `@tailwindcss/vite` — **being replaced by CSS Modules** (see below)
- Data: Supabase (`@supabase/supabase-js`) — **being replaced by Firebase** (see below)
- Animations: `motion` (`motion/react`)
- Deployed on Netlify (`netlify.toml`, publishes `dist`)

## Commands

- `npm run dev` — dev server
- `npm run build` — type-check (`tsc -b`) + production build
- `npm run lint` — ESLint
- `npm test` — run all tests once (`npm run test:watch` re-runs them as you edit)
- `npm run test:rules` — test the Firestore security rules in the local emulator (needs Java 25+)
- Verify changes with lint, build and tests. CI (`.github/workflows/ci.yml`) runs all of these on every PR.

## Testing & validation

- Vitest + React Testing Library (jsdom). Tests sit next to the code as `*.test.ts(x)`; config is in `vite.config.ts`.
- Render components with `renderWithProviders` from `src/test/`. Tests run in English by default (`src/test/setup.ts`).
- Mock the data layer in `src/utils/`; tests must never reach a real database.
- Every bug fix gets a regression test and every new feature gets tests.
- Security rules live in `firestore.rules`, their tests in `tests/firestore-rules.test.ts`. Any rule change needs a test for what it allows and what it refuses.
- Planned (#17): RSVP data validated with one Zod schema (form + TypeScript type). The same limits must also be enforced in Firestore security rules: client-side checks can be bypassed.

## Structure

- `src/App.tsx` — switches between `login`, `guest` and `couple` views (no router; `AnimatePresence` handles transitions)
- `src/components/` — `LoginPage` (demo buttons, no real auth), `GuestPage` (sections + `RSVP`), `CouplePage` (RSVP dashboard), `Header`, `Sidebar`, `Section`
- `src/contexts/` + `src/hooks/` — `LanguageProvider`/`useLanguage` and `MenuProvider`/`useMenu`
- `src/translations/{it,en}.json` — all UI text. Never hardcode strings: add the key to **both** files and use `getTranslation("section.key")`
- `src/utils/supabaseConfig.ts`, `supabaseClient.ts` — the only data-access layer (`fetchGuests`, `addGuest`)
- `src/types/supabase.ts` — generated Supabase types

## Current data model (Supabase)

Two tables: `guests` (first/last name, email, attendance, menu choice, dietary restrictions) and `plus_ones` (same fields + `guest_id`). Email must be unique per guest.

Env vars (in `.env`, never committed): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Target architecture (agreed, not built yet)

Tracked as GitHub issues. Build toward this; don't reintroduce what it replaces.

- **One Firebase project**, for real weddings. The portfolio demo (`VITE_DEMO_MODE`) uses the same code but keeps fake data in the visitor's browser and never contacts Firebase. It keeps the "Guest View / Couple View" buttons.
- **Multi-wedding data model** in Firestore:
  - `weddings/{weddingId}` — `content` (it/en text: date, venue, menu…). Readable by anyone who knows the wedding ID, so no secrets
  - `…/admins/{uid}` — one document per admin, added in the Firebase console
  - `…/invitations/{inviteId}` — `maxGuests` (1–6), `active`, `answered`, `createdAt`. Guests can read this document, so nothing private goes in it
  - `…/invitationLabels/{inviteId}` — the couple's private label
  - `…/rsvps/{inviteId}` — one RSVP per invitation
- **Guests** get no account: one unguessable invite link each (`/i/:inviteId`). Guests type all their own details; nothing is prefilled.
- **RSVPs are locked once submitted**: guests can create, never read, update or delete. A used link only says it's already been answered and never shows the submitted data. The couple can reset an RSVP from the admin panel. Sending writes the RSVP and `answered: true` in one batch; resetting deletes the RSVP and sets `answered: false` in one batch. The rules refuse either half alone.
- **Security rules**: invitations can be read by ID but never listed; RSVP create only for an active invitation, within its seat limit, and only if none exists yet; admins read only their own wedding. Add App Check.
- **Couple** signs in with Firebase Auth. Admin panel = RSVP dashboard + Invitations tab (create, copy link, revoke, reset RSVP). It doesn't edit wedding content.
- **Routing**: `/i/:inviteId` and `/admin`, with a Netlify rewrite of all paths to `index.html`.
- **Content**: UI strings stay in `src/translations/*.json`; wedding-specific text moves to Firestore. The repo is public: never commit real wedding details or guest data.
- **No automated emails.** Confirmation emails are backlog only.
- RSVPs include dietary restrictions (sensitive under GDPR): collect only what's needed and show a short privacy note on the form.

## Planned migrations

### Supabase → Firebase (Firestore)
- Don't add new Supabase code.
- Use the data model above, not the old `guests` / `plus_ones` tables.
- Keep data access behind functions in `src/utils/`, not inside components.
- The project used Firebase before commit `ff602f7` (see `src/utils/firebase.ts` and `src/utils/firestore.ts` in git history) — use that as a starting point.
- The Postgres duplicate-email check (error code `23505`) goes away: one RSVP per invitation replaces it.
- Known gap: the `addGuest` call in `RSVP.tsx` is commented out, so RSVPs are never saved. It should save — re-enable it against Firestore as part of this migration.
- Update env vars, `netlify.toml` (`SECRETS_SCAN_OMIT_KEYS`) and the README when done.

### Tailwind → CSS Modules
- The approach isn't decided yet. Don't start converting components or adding `.module.css` files on your own — plan the migration with the user first.
- Once Tailwind is fully gone, remove `tailwindcss`, `@tailwindcss/vite`, `prettier-plugin-tailwindcss`, `tailwind.config.js` and the `@import "tailwindcss"` line in `src/index.css`.

## Git & PRs

- Branches: `jacopocongia/<short-kebab-description>`. Never work directly on `main`.
- PR titles and descriptions: short and plain — a one-line title and a few bullets at most. No long explanations, no headings, no checklists.
- No Claude attribution in commits or PRs.
