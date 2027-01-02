import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useLanguage } from "../hooks/useLanguage";
import { CONTENT_SECTIONS, type WeddingContent } from "../types/content";
import { type Invitation } from "../types/invitation";
import { type SectionId } from "../types/navlinks";
import { fetchContent } from "../utils/content";
import { isDarkSection } from "../utils/isDarkSection";
import { fetchInvitation } from "../utils/rsvps";
import { getWeddingText } from "../utils/weddingText";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Section from "./Section";
import RSVP from "./RSVP";

interface GuestPageProps {
  weddingId: string;
  inviteId: string;
}

// "unavailable": the invitation or the wedding's text couldn't be read, for
// example offline
type PageState = Invitation | { status: "loading" | "unavailable" };

const NO_CONTENT: WeddingContent = { it: {}, en: {} };

const isForGuests = ({ status }: PageState) =>
  status === "open" || status === "answered";

// What an invite link leads to. The wedding's details only show for a link that
// is open or already answered.
function GuestPage({ weddingId, inviteId }: GuestPageProps) {
  const { language, getTranslation } = useLanguage();
  const [invitation, setInvitation] = useState<PageState>({
    status: "loading",
  });
  const [content, setContent] = useState(NO_CONTENT);
  const [attempt, setAttempt] = useState(1);
  const { status } = invitation;
  const showsDetails = isForGuests(invitation);

  const picture = content.picture_url
    ? {
        src: content.picture_url,
        alt: getWeddingText(content, "picture_alt", language),
        credit: content.picture_credit,
      }
    : undefined;
  // A section shows if the couple wrote something for it, in any language
  const writtenSections = CONTENT_SECTIONS.filter(
    (id) =>
      content.it[id] || content.en[id] || (id === "us" && content.picture_url),
  );
  const sections: SectionId[] = showsDetails
    ? [...writtenSections, "rsvp"]
    : [];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let isStopped = false;
    const load = async () => {
      const loaded = await fetchInvitation(weddingId, inviteId);
      // Only asked for when the link gives a right to see it
      const text = isForGuests(loaded)
        ? await fetchContent(weddingId)
        : NO_CONTENT;
      if (isStopped) return;
      setInvitation(loaded);
      setContent(text);
    };
    load().catch((err) => {
      console.error("Failed to load the invitation:", err);
      if (!isStopped) setInvitation({ status: "unavailable" });
    });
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
      <Header sections={sections} />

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
          <Sidebar sections={sections} />
          {writtenSections.map((id) => (
            <Section
              key={id}
              id={id}
              title={getTranslation(`guest_view.${id}_title`)}
              text={getWeddingText(content, id, language)}
              picture={id === "us" ? picture : undefined}
              dark={isDarkSection(sections, id)}
            />
          ))}
          <Section
            title={getTranslation("guest_view.rsvp_title")}
            id="rsvp"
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
