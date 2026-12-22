import { AnimatePresence } from "motion/react";
import { Route, Switch, useLocation } from "wouter";
import LoginPage from "./components/LoginPage";
import GuestPage from "./components/GuestPage";
import AdminPage from "./components/AdminPage";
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

        {/* The demo's dashboard is made up, so it needs no login */}
        <Route path="/admin">
          {isDemoMode() ? (
            <CouplePage weddingId={getWeddingId()} />
          ) : (
            <AdminPage weddingId={getWeddingId()} />
          )}
        </Route>

        <Route>
          <NotFoundPage />
        </Route>
      </Switch>
    </AnimatePresence>
  );
}

export default App;
