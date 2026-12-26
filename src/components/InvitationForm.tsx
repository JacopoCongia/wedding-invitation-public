import { useId, useState } from "react";
import { useLanguage } from "../hooks/useLanguage";
import { type InvitationDetails } from "../types/invitation";

interface InvitationFormProps {
  invitation?: InvitationDetails; // left out when creating a new one
  onSubmit: (details: InvitationDetails) => Promise<boolean>; // whether it was saved
  submitText: string;
  successText?: string;
  errorText: string;
}

// The same limits as in firestore.rules
const MAX_LABEL_LENGTH = 100;
const SEATS = [1, 2, 3, 4, 5, 6];

const INPUT_CLASSES =
  "mt-1 w-full rounded border border-neutral-400 bg-white p-2";

// Who an invitation is for and how many seats it has
function InvitationForm({
  invitation,
  onSubmit,
  submitText,
  successText,
  errorText,
}: InvitationFormProps) {
  const { getTranslation } = useLanguage();
  const id = useId();
  const [label, setLabel] = useState(invitation?.label ?? "");
  const [maxGuests, setMaxGuests] = useState(invitation?.maxGuests ?? 2);
  const [status, setStatus] = useState<
    "ready" | "busy" | "no_label" | "failed" | "done"
  >("ready");
  const isBusy = status === "busy";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;
    if (!label.trim()) return setStatus("no_label");
    setStatus("busy");
    const isSaved = await onSubmit({ label: label.trim(), maxGuests });
    setStatus(isSaved ? "done" : "failed");
    // Ready for the next one, unless the couple is already typing it
    if (isSaved && !invitation) setLabel((now) => (now === label ? "" : now));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <label htmlFor={`${id}-label`}>
          {getTranslation("couple_invitations.label")}
        </label>
        <input
          type="text"
          id={`${id}-label`}
          autoComplete="off"
          maxLength={MAX_LABEL_LENGTH}
          aria-describedby={`${id}-label-hint`}
          aria-invalid={status === "no_label"}
          className={INPUT_CLASSES}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <p id={`${id}-label-hint`} className="mt-1 text-sm">
          {getTranslation("couple_invitations.label_hint")}
        </p>
      </div>

      <div>
        <label htmlFor={`${id}-seats`}>
          {getTranslation("couple_invitations.seats")}
        </label>
        <select
          id={`${id}-seats`}
          aria-describedby={`${id}-seats-hint`}
          className={INPUT_CLASSES}
          value={maxGuests}
          onChange={(e) => setMaxGuests(Number(e.target.value))}
        >
          {SEATS.map((seats) => (
            <option key={seats}>{seats}</option>
          ))}
        </select>
        <p id={`${id}-seats-hint`} className="mt-1 text-sm">
          {getTranslation("couple_invitations.seats_hint")}
        </p>
      </div>

      {(status === "no_label" || status === "failed") && (
        <p role="alert" className="text-red-700">
          {status === "failed"
            ? errorText
            : getTranslation("couple_invitations.missing_label")}
        </p>
      )}

      {/* Not "disabled" while busy: that would lose the keyboard's place */}
      <button
        type="submit"
        aria-disabled={isBusy}
        className="cursor-pointer bg-emerald-800 p-3 text-neutral-50 select-none hover:opacity-85 aria-disabled:cursor-default aria-disabled:opacity-60"
      >
        {isBusy ? getTranslation("general.loading") : submitText}
      </button>

      <p role="status" className="text-emerald-800">
        {status === "done" && successText}
      </p>
    </form>
  );
}

export default InvitationForm;
