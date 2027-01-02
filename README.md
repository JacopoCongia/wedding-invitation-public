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

<h3>Write the wedding's text (real sites only):</h3>

The names, date, venue, menu and gifts aren't in this repository: guests' pages read them from Firestore. In the Firebase console, open Firestore Database and add a map called `content` to the document `weddings/{VITE_WEDDING_ID}`:

```yaml
content: # map
  it: # map
    us: "Ciao! Siamo Anna e Marco.\nVi aspettiamo!"
    where_and_when: "Ci sposiamo il 12 maggio alle 15:30, in riva al lago."
    menu: "Piatti della tradizione, anche in versione vegetariana."
    gift: "Il regalo più bello è la vostra presenza."
    picture_alt: "Anna e Marco al mare"
  en: # map
    us: "Hi! We're Anna and Marco.\nSee you there!"
    where_and_when: "We're getting married on May 12 at 3:30 PM, by the lake."
    menu: "Traditional dishes, with vegetarian versions."
    gift: "Your presence is the best gift."
    picture_alt: "Anna and Marco by the sea"
  picture_url: "https://example.com/anna-and-marco.jpg"
  picture_credit: "Photo: Zia Carla"
```

- **Never write anything private there**, for example bank details: anyone who knows the wedding ID can read all of `content`, even without an invite link.
- Every value is a string, typed without the quotes. Type `\n` where a new paragraph should start.
- Everything is optional. A text in only one language is shown in both; a section with no text at all disappears, together with its links. The RSVP form always stays.
- `picture_url` is the address of a picture that is already online, `picture_alt` describes it for people who can't see it, and `picture_credit` appears under it. Without `picture_url` there is no picture.

<h3>Give the couple access (real sites only):</h3>

There is no sign-up page. In the Firebase console:

1. Security > Authentication > Sign-in method: enable Email/Password.
2. Authentication > Settings > User actions: switch off account creation, so only you can add accounts.
3. Authentication > Users: add a user with their email and a password, then copy their User UID.
4. Firestore Database: add a document at `weddings/{VITE_WEDDING_ID}/admins/{User UID}`. It can be empty.

<h3>Fonts:</h3>

Montserrat and Great Vibes, both under the SIL Open Font License (texts in `public/licenses/`). They are served from the site itself, so guests' browsers don't ask Google for them.
