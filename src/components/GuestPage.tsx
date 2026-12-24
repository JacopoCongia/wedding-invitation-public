import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useLanguage } from "../hooks/useLanguage";
import { type Invitation } from "../types/invitation";
import { fetchInvitation } from "../utils/rsvps";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Section from "./Section";
import RSVP from "./RSVP";

interface GuestPageProps {
  weddingId: string;
  inviteId: string;
}

// "unavailable": the invitation couldn't be read, for example offline
type PageState = Invitation | { status: "loading" | "unavailable" };

// What an invite link leads to. The wedding's details only show for a link that
// is open or already answered.
function GuestPage({ weddingId, inviteId }: GuestPageProps) {
  const { getTranslation } = useLanguage();
  const [invitation, setInvitation] = useState<PageState>({
    status: "loading",
  });
  const [attempt, setAttempt] = useState(1);
  const { status } = invitation;
  const showsDetails = status === "open" || status === "answered";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let isStopped = false;
    fetchInvitation(weddingId, inviteId).then(
      (loaded) => {
        if (!isStopped) setInvitation(loaded);
      },
      (err) => {
        console.error("Failed to load the invitation:", err);
        if (!isStopped) setInvitation({ status: "unavailable" });
      },
    );
    return () => {
      isStopped = true;
    };
  }, [weddingId, inviteId, attempt]);

  const tryAgain = () => {
    setInvitation({ status: "loading" });
    setAttempt((prev) => prev + 1);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Header showNavigation={showsDetails} />

      {!showsDetails && (
        <main className="flex min-h-[calc(100vh-60px)] flex-col items-center justify-center gap-6 bg-neutral-50 px-5 py-8 text-center text-neutral-700">
          {status === "loading" && (
            <p role="status">{getTranslation("general.loading")}</p>
          )}

          {(status === "revoked" || status === "not_found") && (
            <>
              <h1 className="text-3xl font-bold">
                {getTranslation(`invitation.${status}_title`)}
              </h1>
              <p className="max-w-[500px]">
                {getTranslation(`invitation.${status}_message`)}
              </p>
            </>
          )}

          {status === "unavailable" && (
            <>
              <p role="alert" className="max-w-[500px]">
                {getTranslation("invitation.unavailable")}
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
        </main>
      )}

      {showsDetails && (
        <>
          <Sidebar />
          <Section
            title={getTranslation("guest_view.us_title")}
            content={[
              getTranslation("guest_view.sections.us_1"),
              getTranslation("guest_view.sections.us_2"),
              getTranslation("guest_view.sections.us_3"),
            ]}
            picture={{
              src: "/couple_picture.jpg",
              alt: "Picture of the Couple",
              credit: "Photo by: Nathan McBride on Unsplash",
            }}
            id={"us"}
            dark
          />
          <Section
            title={getTranslation("guest_view.where_and_when_title")}
            content={[getTranslation("guest_view.sections.where_and_when")]}
            id={"where_and_when"}
          />
          <Section
            title={getTranslation("guest_view.menu_title")}
            content={[getTranslation("guest_view.sections.menu")]}
            id={"menu"}
            dark
          />
          <Section
            title={getTranslation("guest_view.gift_title")}
            content={[getTranslation("guest_view.sections.gift_registry")]}
            id={"gift"}
          />
          <Section
            title={getTranslation("guest_view.rsvp_title")}
            content={[]}
            id={"rsvp"}
            dark
          >
            {invitation.status === "open" ? (
              <RSVP
                weddingId={weddingId}
                inviteId={inviteId}
                maxGuests={invitation.maxGuests}
                onInvitationChange={setInvitation}
              />
            ) : (
              <p
                role="status"
                className="px-5 text-center text-[1.8rem] leading-12 whitespace-pre-line"
              >
                {getTranslation("invitation.answered")}
              </p>
            )}
          </Section>
        </>
      )}
    </motion.div>
  );
}

export default GuestPage;
