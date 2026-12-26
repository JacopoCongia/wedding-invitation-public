import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useLanguage } from "../hooks/useLanguage";
import { type ManagedInvitation } from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";
import { fetchInvitations } from "../utils/invitations";
import { fetchRsvps } from "../utils/rsvps";
import Header from "./Header";
import InvitationsTab from "./InvitationsTab";
import RsvpDashboard from "./RsvpDashboard";

interface CouplePageProps {
  weddingId: string;
  onSignOut?: () => void; // left out in the demo, which has no login
}

const TABS = ["rsvps", "invitations"] as const;

function CouplePage({ weddingId, onSignOut }: CouplePageProps) {
  const { getTranslation } = useLanguage();
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [invitations, setInvitations] = useState<ManagedInvitation[]>([]);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );
  const [attempt, setAttempt] = useState(1);
  const [openTab, setOpenTab] = useState<(typeof TABS)[number]>("rsvps");
  const tabButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    let isStopped = false;
    Promise.all([fetchRsvps(weddingId), fetchInvitations(weddingId)]).then(
      ([loadedRsvps, loadedInvitations]) => {
        if (isStopped) return;
        setRsvps(loadedRsvps);
        setInvitations(loadedInvitations);
        setStatus("loaded");
      },
      (err) => {
        console.error("Failed to load the RSVPs and invitations:", err);
        if (!isStopped) setStatus("failed");
      },
    );
    return () => {
      isStopped = true;
    };
  }, [weddingId, attempt]);

  const tryAgain = () => {
    setStatus("loading");
    setAttempt((prev) => prev + 1);
  };

  // Adds a new invitation, or replaces the old version of a changed one
  const saveInvitation = (saved: ManagedInvitation) =>
    setInvitations((prev) => [
      ...prev.filter(({ id }) => id !== saved.id),
      saved,
    ]);

  // null: the invitation no longer has an RSVP
  const replaceRsvp = (inviteId: string, rsvp: Rsvp | null) =>
    setRsvps((prev) => [
      ...prev.filter(({ id }) => id !== inviteId),
      ...(rsvp ? [rsvp] : []),
    ]);

  // Tab moves to the open tab only; the arrow keys switch between the tabs
  const handleTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const other = openTab === "rsvps" ? "invitations" : "rsvps";
    setOpenTab(other);
    tabButtons.current[other]?.focus();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Header />
      <main className="min-h-[calc(100vh-60px)] bg-neutral-50 px-4 py-6 text-neutral-700">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">
            {getTranslation("couple_view.dashboard_title")}
          </h1>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="cursor-pointer px-4 py-2 underline hover:text-neutral-500"
            >
              {getTranslation("admin_login.sign_out")}
            </button>
          )}
        </div>

        {status === "loading" && (
          <p role="status">{getTranslation("general.loading")}</p>
        )}

        {status === "failed" && (
          <>
            <p role="alert" className="mb-4 text-red-600">
              {getTranslation("couple_view.load_error")}
            </p>
            <button
              type="button"
              onClick={tryAgain}
              className="cursor-pointer bg-emerald-800 px-6 py-3 text-neutral-50 select-none hover:opacity-85"
            >
              {getTranslation("general.try_again")}
            </button>
          </>
        )}

        {status === "loaded" && (
          <>
            <div
              role="tablist"
              aria-label={getTranslation("couple_view.dashboard_title")}
              className="mb-6 flex border-b border-neutral-300"
            >
              {TABS.map((tab) => (
                <button
                  key={tab}
                  ref={(button) => {
                    tabButtons.current[tab] = button;
                  }}
                  type="button"
                  role="tab"
                  id={`${tab}-tab`}
                  aria-selected={openTab === tab}
                  aria-controls={`${tab}-panel`}
                  tabIndex={openTab === tab ? 0 : -1}
                  onClick={() => setOpenTab(tab)}
                  onKeyDown={handleTabKey}
                  className={`-mb-px cursor-pointer border-b-4 px-4 py-3 ${
                    openTab === tab
                      ? "border-emerald-800 font-semibold text-emerald-800"
                      : "border-transparent hover:text-neutral-500"
                  }`}
                >
                  {getTranslation(`couple_view.${tab}_tab`)}
                </button>
              ))}
            </div>

            {/* The closed tab is only hidden, so nothing typed there is lost */}
            <div
              role="tabpanel"
              id="rsvps-panel"
              aria-labelledby="rsvps-tab"
              hidden={openTab !== "rsvps"}
            >
              <RsvpDashboard rsvps={rsvps} invitations={invitations} />
            </div>
            <div
              role="tabpanel"
              id="invitations-panel"
              aria-labelledby="invitations-tab"
              hidden={openTab !== "invitations"}
            >
              <InvitationsTab
                weddingId={weddingId}
                invitations={invitations}
                rsvps={rsvps}
                onInvitationSaved={saveInvitation}
                onRsvpChange={replaceRsvp}
              />
            </div>
          </>
        )}
      </main>
    </motion.div>
  );
}

export default CouplePage;
