import { useState } from "react";
import { useLanguage } from "../hooks/useLanguage";
import {
  type InvitationDetails,
  type InvitationStatus,
  type ManagedInvitation,
} from "../types/invitation";
import { type Rsvp } from "../types/rsvp-form";
import { getInvitationStatus } from "../utils/getInvitationStatus";
import { createInvitation, createInviteId } from "../utils/invitations";
import { isDemoMode } from "../utils/site";
import InvitationForm from "./InvitationForm";
import InvitationItem from "./InvitationItem";

interface InvitationsTabProps {
  weddingId: string;
  invitations: ManagedInvitation[];
  rsvps: Rsvp[];
  onInvitationSaved: (invitation: ManagedInvitation) => void;
  onRsvpChange: (inviteId: string, rsvp: Rsvp | null) => void;
}

const STATUSES = ["waiting", "answered", "revoked"] as const;

function InvitationsTab({
  weddingId,
  invitations,
  rsvps,
  onInvitationSaved,
  onRsvpChange,
}: InvitationsTabProps) {
  const { getTranslation } = useLanguage();
  // Kept until the invitation is surely created: trying again with the same ID
  // can't create it twice
  const [nextId, setNextId] = useState(createInviteId);

  const rsvpsById = new Map(rsvps.map((rsvp) => [rsvp.id, rsvp]));
  const newestFirst = [...invitations].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  const countWithStatus = (status: InvitationStatus) =>
    invitations.filter(
      (invitation) =>
        getInvitationStatus(invitation, rsvpsById.get(invitation.id)) ===
        status,
    ).length;

  const create = async (details: InvitationDetails) => {
    try {
      onInvitationSaved(await createInvitation(weddingId, nextId, details));
      setNextId(createInviteId());
      return true;
    } catch (err) {
      console.error("Failed to create the invitation:", err);
      return false;
    }
  };

  return (
    <div className="flex flex-col gap-8 min-[1000px]:flex-row min-[1000px]:items-start">
      <section className="rounded-xl bg-emerald-50 p-4 min-[1000px]:w-[350px]">
        <h2 className="mb-4 text-xl font-semibold">
          {getTranslation("couple_invitations.create_title")}
        </h2>
        <InvitationForm
          onSubmit={create}
          submitText={getTranslation("couple_invitations.create")}
          successText={getTranslation("couple_invitations.created")}
          errorText={getTranslation("couple_invitations.create_error")}
        />
      </section>

      <section className="min-w-0 flex-1">
        <h2 className="mb-2 text-xl font-semibold">
          {getTranslation("couple_invitations.list_title")}
        </h2>
        {isDemoMode() && (
          <p className="mb-2 text-sm">
            {getTranslation("couple_invitations.demo_note")}
          </p>
        )}

        {invitations.length === 0 ? (
          <p>{getTranslation("couple_invitations.empty")}</p>
        ) : (
          <>
            <p className="mb-4 text-sm">
              {STATUSES.map(
                (status) =>
                  `${getTranslation(`couple_invitations.${status}`)}: ${countWithStatus(status)}`,
              ).join(" · ")}
            </p>
            <ul className="flex flex-col gap-3">
              {newestFirst.map((invitation) => (
                <InvitationItem
                  key={invitation.id}
                  weddingId={weddingId}
                  invitation={invitation}
                  rsvp={rsvpsById.get(invitation.id)}
                  onSaved={onInvitationSaved}
                  onRsvpChange={onRsvpChange}
                />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

export default InvitationsTab;
