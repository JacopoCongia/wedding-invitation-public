<h1>A Wedding Website handling information about the event and the option to RSVP.</h1>

<h3>Built using:</h3> 
<ul>
  <li>React.js</li>
  <li>TypeScript</li>
  <li>TailwindCSS</li>
  <li>Firebase (Firestore)</li>
  <li>wouter (routing)</li>
</ul>

<h3>Run it locally:</h3>

```bash
npm install
cp .env.example .env
npm run dev
```

`VITE_DEMO_MODE=true` runs the demo: made-up RSVPs, and anything you send stays in your own browser. The build stops without it, because the Firestore version has no login or invite links yet.

<h3>Pages:</h3>

- `/`: start page, only in the demo
- `/i/:inviteId`: the guest's page, opened from their invite link (`/i/demo` in the demo)
- `/admin`: the couple's dashboard, only in the demo until it has a login
