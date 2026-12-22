import { AnimatePresence } from "motion/react";
import { Route, Switch, useLocation } from "wouter";
import LoginPage from "./components/LoginPage";
import GuestPage from "./components/GuestPage";
import CouplePage from "./components/CouplePage";
import NotFoundPage from "./components/NotFoundPage";
import { getWeddingId, isDemoMode } from "./utils/site";

function App() {
  const [location] = useLocation();

  return (
    <AnimatePresence mode="wait">
      {/* "location" keeps the old page in place while it fades out */}
      <Switch key={location} location={location}>
        {isDemoMode() && (
          <Route path="/">
            <LoginPage />
          </Route>
        )}

        <Route path="/i/:inviteId">
          {({ inviteId }) => (
            <GuestPage weddingId={getWeddingId()} inviteId={inviteId} />
          )}
        </Route>

        {/* Demo only until the couple has a login (#8) */}
        {isDemoMode() && (
          <Route path="/admin">
            <CouplePage weddingId={getWeddingId()} />
          </Route>
        )}

        <Route>
          <NotFoundPage />
        </Route>
      </Switch>
    </AnimatePresence>
  );
}

export default App;
