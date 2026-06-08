"use client";

import type { BookingStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type BookingActionsProps = {
  bookingId: string;
  status: BookingStatus;
};

type ActionState = "idle" | "approving" | "declining";

export function BookingActions({ bookingId, status }: BookingActionsProps) {
  const router = useRouter();
  const [actionState, setActionState] = useState<ActionState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (status !== "pending_approval") {
    return <span className="muted">No action</span>;
  }

  async function submitAction(action: "approve" | "decline") {
    setActionState(action === "approve" ? "approving" : "declining");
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
      {errorMessage ? <p className="error">{errorMessage}</p> : null}
    </div>
  );
}
