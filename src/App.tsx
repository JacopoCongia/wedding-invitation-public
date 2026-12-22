import { useState } from "react";
import { AnimatePresence } from "motion/react";
import LoginPage from "./components/LoginPage";
import GuestPage from "./components/GuestPage";
import CouplePage from "./components/CouplePage";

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
          key="guest"
        />
      )}

      {loggedInView === "couple" && (
        <CouplePage
          setLoggedInView={setLoggedInView}
          key="couple"
        />
      )}
    </AnimatePresence>
  );
}

export default App;
