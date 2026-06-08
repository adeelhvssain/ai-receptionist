"use client";

import type { BookingStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { EditBookingForm } from "./EditBookingForm";

type BookingActionsProps = {
  bookingId: string;
  status: BookingStatus;
  startsAt: string;
  partySize: number;
  notes: string | null;
  timeZone: string;
};

type BookingAction = "approve" | "decline" | "cancel";

type ActionState = "idle" | "approving" | "declining" | "cancelling";

export function BookingActions({
  bookingId,
  status,
  startsAt,
  partySize,
  notes,
  timeZone,
}: BookingActionsProps) {
  const router = useRouter();
  const [actionState, setActionState] = useState<ActionState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  if (!isActionableStatus(status)) {
    return <span className="muted">No action</span>;
  }

  async function submitAction(action: BookingAction) {
    setActionState(mapActionToState(action));
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/admin/bookings/${bookingId}/${action}`, {
        method: "POST",
      });

      if (!response.ok) {
        setErrorMessage("Could not update booking. Please refresh and try again.");
        return;
      }

      router.refresh();
    } finally {
      setActionState("idle");
    }
  }

  return (
    <div className="booking-actions">
      {isEditing ? (
        <EditBookingForm
          bookingId={bookingId}
          startsAt={startsAt}
          partySize={partySize}
          notes={notes}
          timeZone={timeZone}
          onCancel={() => setIsEditing(false)}
        />
      ) : null}
      <button
        type="button"
        className="secondary"
        onClick={() => setIsEditing((currentValue) => !currentValue)}
        disabled={actionState !== "idle"}
      >
        {isEditing ? "Hide edit" : "Edit"}
      </button>
      {status === "pending_approval" ? (
        <>
          <button
            type="button"
            onClick={() => void submitAction("approve")}
            disabled={actionState !== "idle"}
          >
            {actionState === "approving" ? "Approving..." : "Approve"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => void submitAction("decline")}
            disabled={actionState !== "idle"}
          >
            {actionState === "declining" ? "Declining..." : "Decline"}
          </button>
        </>
      ) : (
        <button
          type="button"
          className="secondary"
          onClick={() => void submitAction("cancel")}
          disabled={actionState !== "idle"}
        >
          {actionState === "cancelling" ? "Cancelling..." : "Cancel"}
        </button>
      )}
      {errorMessage ? <p className="error">{errorMessage}</p> : null}
    </div>
  );
}

function isActionableStatus(status: BookingStatus): boolean {
  return status === "pending_approval" || status === "confirmed" || status === "needs_follow_up";
}

function mapActionToState(action: BookingAction): ActionState {
  if (action === "approve") {
    return "approving";
  }

  if (action === "decline") {
    return "declining";
  }

  return "cancelling";
}
