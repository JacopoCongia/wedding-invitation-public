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
- No test suite. Verify changes with `npm run build` and `npm run lint`.

## Structure

- `src/App.tsx` — switches between `login`, `guest` and `couple` views (no router; `AnimatePresence` handles transitions)
- `src/components/` — `LoginPage` (demo buttons, no real auth), `GuestPage` (sections + `RSVP`), `CouplePage` (RSVP dashboard), `Header`, `Sidebar`, `Section`
- `src/contexts/` + `src/hooks/` — `LanguageProvider`/`useLanguage` and `MenuProvider`/`useMenu`
- `src/translations/{it,en}.json` — all UI text. Never hardcode strings: add the key to **both** files and use `getTranslation("section.key")`
- `src/utils/supabaseConfig.ts`, `supabaseClient.ts` — the only data-access layer (`fetchGuests`, `addGuest`)
- `src/types/supabase.ts` — generated Supabase types

## Data model

Two collections: `guests` (first/last name, email, attendance, menu choice, dietary restrictions) and `plus_ones` (same fields + `guest_id`). Email must be unique per guest.

Env vars (in `.env`, never committed): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Planned migrations

### Supabase → Firebase (Firestore)
- Don't add new Supabase code.
- Target is **Firestore**, with `guests` and `plus_ones` as collections.
- Keep all data access behind `src/utils/` functions with the same signatures, so components don't change.
- The project used Firebase before commit `ff602f7` (see `src/utils/firebase.ts` and `src/utils/firestore.ts` in git history) — use that as a starting point.
- Replace the Postgres-specific duplicate-email check (error code `23505`) with an equivalent Firebase check.
- Known gap: the `addGuest` call in `RSVP.tsx` is commented out, so RSVPs are never saved. It should save — re-enable it against Firestore as part of this migration.
- Update env vars, `netlify.toml` (`SECRETS_SCAN_OMIT_KEYS`) and the README when done.

### Tailwind → CSS Modules
- The approach isn't decided yet. Don't start converting components or adding `.module.css` files on your own — plan the migration with the user first.
- Once Tailwind is fully gone, remove `tailwindcss`, `@tailwindcss/vite`, `prettier-plugin-tailwindcss`, `tailwind.config.js` and the `@import "tailwindcss"` line in `src/index.css`.

## Git & PRs

- Branches: `jacopocongia/<short-kebab-description>`. Never work directly on `main`.
- PR titles and descriptions: short and plain — a one-line title and a few bullets at most. No long explanations, no headings, no checklists.
- No Claude attribution in commits or PRs.
