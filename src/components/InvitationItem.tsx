import { useId, useRef, useState } from "react";
import { useLanguage } from "../hooks/useLanguage";
import {
  type InvitationDetails,
  type InvitationStatus,
  type ManagedInvitation,
} from "../types/invitation";
import { type TranslationName } from "../types/language";
import { type Rsvp } from "../types/rsvp-form";
import { getInvitationStatus } from "../utils/getInvitationStatus";
import {
  getInviteLink,
  resetRsvp,
  setInvitationActive,
  updateInvitation,
} from "../utils/invitations";
import Dialog from "./Dialog";
import InvitationForm from "./InvitationForm";

interface InvitationItemProps {
  weddingId: string;
  invitation: ManagedInvitation;
  rsvp?: Rsvp;
  onSaved: (invitation: ManagedInvitation) => void;
  onRsvpChange: (inviteId: string, rsvp: Rsvp | null) => void;
}

type TextName = TranslationName<"couple_invitations">;

// How the last action ended
interface Message {
  key: TextName;
  isError?: boolean;
}

const STATUS_COLORS: Record<InvitationStatus, string> = {
  waiting: "bg-amber-100 text-amber-900",
  answered: "bg-green-100 text-green-800",
  revoked: "bg-red-100 text-red-800",
};

const BUTTON_CLASSES =
  "cursor-pointer rounded border border-neutral-400 bg-white px-3 py-2 text-sm select-none hover:bg-neutral-100 aria-disabled:cursor-default aria-disabled:opacity-60";

// One invitation in the couple's list, with everything they can do to it
function InvitationItem({
  weddingId,
  invitation,
  rsvp,
  onSaved,
  onRsvpChange,
}: InvitationItemProps) {
  const { getTranslation } = useLanguage();
  const text = (key: TextName) => getTranslation(`couple_invitations.${key}`);
  const labelId = useId();
  const messageRef = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showsLink, setShowsLink] = useState(false);
  const [openDialog, setOpenDialog] = useState<"edit" | "reset" | null>(null);

  const { id, active, maxGuests } = invitation;
  const label = invitation.label || text("no_label");
  const status = getInvitationStatus(invitation, rsvp);
  const link = getInviteLink(id);
  const closeDialog = () => setOpenDialog(null);

  // Runs one change at a time, shows how it ended and tells if it succeeded
  const run = async (
    change: () => Promise<Message>,
    errorKey: TextName,
  ): Promise<boolean> => {
    if (isBusy) return false;
    setIsBusy(true);
    setMessage(null);
    try {
      setMessage(await change());
      return true;
    } catch (err) {
      console.error("Failed to change the invitation:", err);
      setMessage({ key: errorKey, isError: true });
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const copyLink = async () => {
    setShowsLink(false);
    try {
      await navigator.clipboard.writeText(link);
      setMessage({ key: "link_copied" });
    } catch {
      // Blocked by the browser: show the link, to copy it by hand
      setMessage({ key: "copy_failed", isError: true });
      setShowsLink(true);
    }
  };

  const toggleActive = () =>
    run(async () => {
      await setInvitationActive(weddingId, id, !active);
      onSaved({ ...invitation, active: !active });
      setShowsLink(false);
      return { key: active ? "revoke_done" : "restore_done" };
    }, "change_error");

  const saveDetails = (details: InvitationDetails) =>
    run(async () => {
      await updateInvitation(weddingId, id, details);
      onSaved({ ...invitation, ...details });
      closeDialog();
      return { key: "edit_done" };
    }, "change_error");

  const reset = (confirmed: Rsvp) => {
    closeDialog();
    run(async () => {
      const newer = await resetRsvp(weddingId, confirmed);
      onRsvpChange(id, newer);
      // The button that was just used is about to disappear
      messageRef.current?.focus();
      if (newer) return { key: "reset_newer", isError: true };
      return { key: active ? "reset_done" : "reset_done_revoked" };
    }, "reset_error");
  };

  return (
    <li className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 id={labelId} className="min-w-0 font-semibold break-words">
          {label}
        </h3>
        <span
          className={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
        >
          {text(status)}
        </span>
        <p className="w-full text-sm">
          {text("seats")}: {maxGuests}
          {rsvp && (
            <>
              {" · "}
              {text("answer_from")}: {rsvp.firstName} {rsvp.lastName}
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {active && (
          <button
            type="button"
            aria-describedby={labelId}
            onClick={copyLink}
            className={BUTTON_CLASSES}
          >
            {text("copy_link")}
          </button>
        )}
        <button
          type="button"
          aria-describedby={labelId}
          aria-disabled={isBusy}
          onClick={() => !isBusy && setOpenDialog("edit")}
          className={BUTTON_CLASSES}
        >
          {text("edit")}
        </button>
        <button
          type="button"
          aria-describedby={labelId}
          aria-disabled={isBusy}
          onClick={toggleActive}
          className={BUTTON_CLASSES}
        >
          {text(active ? "revoke" : "restore")}
        </button>
        {rsvp && (
          <button
            type="button"
            aria-describedby={labelId}
            aria-disabled={isBusy}
            onClick={() => !isBusy && setOpenDialog("reset")}
            className={`${BUTTON_CLASSES} text-red-700`}
          >
            {text("reset")}
          </button>
        )}
      </div>

      <p
        ref={messageRef}
        role="status"
        tabIndex={-1}
        className={`text-sm not-empty:mt-3 ${message?.isError ? "text-red-700" : "text-emerald-800"}`}
      >
        {isBusy
          ? getTranslation("general.loading")
          : message && text(message.key)}
      </p>
      {showsLink && (
        <input
          type="text"
          readOnly
          autoFocus
          aria-label={text("link")}
          value={link}
          onFocus={(e) => e.target.select()}
          className="mt-2 w-full rounded border border-neutral-400 bg-white p-2 text-sm"
        />
      )}

      {openDialog === "edit" && (
        <Dialog title={text("edit_title")} onClose={closeDialog}>
          {rsvp && <p className="mb-4">{text("edit_answered")}</p>}
          <InvitationForm
            invitation={invitation}
            onSubmit={saveDetails}
            submitText={text("save")}
            errorText={text("change_error")}
          />
          <button
            type="button"
            onClick={closeDialog}
            className="w-full cursor-pointer p-2 underline hover:text-neutral-500"
          >
            {text("cancel")}
          </button>
        </Dialog>
      )}

      {openDialog === "reset" && rsvp && (
        <Dialog title={text("reset_title")} onClose={closeDialog}>
          <dl className="mb-4">
            <dt className="text-sm">{text("answer_from")}</dt>
            <dd className="mb-2 font-semibold break-words">
              {rsvp.firstName} {rsvp.lastName}
            </dd>
            <dt className="text-sm">{text("invitation")}</dt>
            <dd className="font-semibold break-words">{label}</dd>
          </dl>
          <p className="mb-6">
            {text(active ? "reset_warning" : "reset_warning_revoked")}
          </p>
          {/* "Cancel" comes first, so the keyboard starts on the safe choice */}
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={closeDialog}
              className="cursor-pointer border border-neutral-400 px-4 py-3 hover:bg-neutral-100"
            >
              {text("cancel")}
            </button>
            <button
              type="button"
              onClick={() => reset(rsvp)}
              className="cursor-pointer bg-red-700 px-4 py-3 text-neutral-50 hover:opacity-85"
            >
              {text("reset_confirm")}
            </button>
          </div>
        </Dialog>
      )}
    </li>
  );
}

export default InvitationItem;
