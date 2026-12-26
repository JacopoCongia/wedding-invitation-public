<h1>A Wedding Website handling information about the event and the option to RSVP.</h1>

<h3>Built using:</h3> 
<ul>
  <li>React.js</li>
  <li>TypeScript</li>
  <li>TailwindCSS</li>
  <li>Firebase (Firestore, Auth)</li>
  <li>wouter (routing)</li>
</ul>

<h3>Run it locally:</h3>

```bash
npm install
cp .env.example .env
npm run dev
```

`VITE_DEMO_MODE=true` runs the demo: made-up invitations and RSVPs, and anything you send or change stays in your own browser. Any other value means a real wedding site, which needs every other setting in `.env.example`; the build stops if one is missing.

<h3>Try the real version locally:</h3>

```bash
npm run dev:emulators
```

This runs the site with Firebase emulators on your own computer (needs Java 25+). No Firebase project is needed or contacted. The terminal prints made-up accounts for signing in at `/admin` and example invite links (open, one person, answered, revoked), and everything is reset when you stop it.

<h3>Pages:</h3>

- `/`: start page, only in the demo
- `/i/:inviteId`: the guest's page, opened from their invite link (`/i/demo` in the demo). Each link can be answered once; after that it still shows the wedding details, but no form. A revoked link shows only a message
- `/admin`: the couple's page. On a real site they sign in first; the demo needs no login
  - RSVPs: totals and every answer, with the invitation it belongs to
  - Invitations: who hasn't answered yet, and everything to manage invitations: create one, copy its link, change its private label or seats, revoke it (and undo that), or delete an answer so the guest can send a new one

<h3>Give the couple access (real sites only):</h3>

There is no sign-up page. In the Firebase console:

1. Security > Authentication > Sign-in method: enable Email/Password.
2. Authentication > Settings > User actions: switch off account creation, so only you can add accounts.
3. Authentication > Users: add a user with their email and a password, then copy their User UID.
4. Firestore Database: add a document at `weddings/{VITE_WEDDING_ID}/admins/{User UID}`. It can be empty.
