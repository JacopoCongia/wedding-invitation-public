import { useState } from "react";
import { AnimatePresence } from "motion/react";
import LoginPage from "./components/LoginPage";
import GuestPage from "./components/GuestPage";
import CouplePage from "./components/CouplePage";

// The demo has one made-up wedding and invitation. Real IDs will come from the
// page address (#7).
const WEDDING_ID = "demo";
const INVITE_ID = "demo";

function App() {
  const [loggedInView, setLoggedInView] = useState<
    "login" | "guest" | "couple"
  >("login");

  return (
    <AnimatePresence mode="wait">
      {loggedInView === "login" && (
        <LoginPage
          key="login"
          onLogin={setLoggedInView}
        />
      )}

      {loggedInView === "guest" && (
        <GuestPage
          setLoggedInView={setLoggedInView}
          weddingId={WEDDING_ID}
          inviteId={INVITE_ID}
          key="guest"
        />
      )}

      {loggedInView === "couple" && (
        <CouplePage
          setLoggedInView={setLoggedInView}
          weddingId={WEDDING_ID}
          key="couple"
        />
      )}
    </AnimatePresence>
  );
}

export default App;
