"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

type EditBookingFormProps = {
  bookingId: string;
  startsAt: string;
  partySize: number;
  notes: string | null;
  timeZone: string;
  onCancel: () => void;
};

type FormState = "idle" | "submitting";

export function EditBookingForm({
  bookingId,
  startsAt,
  partySize,
  notes,
  timeZone,
  onCancel,
}: EditBookingFormProps) {
  const router = useRouter();
  const [formState, setFormState] = useState<FormState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const defaultDateTime = formatDateTimeForInputs(startsAt, timeZone);

  async function submitAmendment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormState("submitting");
    setMessage(null);
    setErrorMessage(null);

    const formData = new FormData(form);
    const amendedStartsAt = `${formData.get("date")}T${formData.get("time")}:00`;

    try {
      const response = await fetch(`/api/admin/bookings/${bookingId}`, {
        body: JSON.stringify({
          startsAt: amendedStartsAt,
          partySize: Number(formData.get("partySize")),
          notes: formData.get("notes") || null,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "PATCH",
      });

      if (!response.ok) {
        setErrorMessage(await errorMessageFromResponse(response));
        return;
      }

      setMessage("Booking updated.");
      router.refresh();
    } finally {
      setFormState("idle");
    }
  }

  return (
    <form className="edit-booking-form" onSubmit={(event) => void submitAmendment(event)}>
      <label htmlFor={`${bookingId}-date`}>
        Date
        <input
          id={`${bookingId}-date`}
          name="date"
          required
          type="date"
          defaultValue={defaultDateTime.date}
        />
      </label>
      <label htmlFor={`${bookingId}-time`}>
        Time
        <input
          id={`${bookingId}-time`}
          name="time"
          required
          type="time"
          defaultValue={defaultDateTime.time}
        />
      </label>
      <label htmlFor={`${bookingId}-party-size`}>
        Party
        <input
          id={`${bookingId}-party-size`}
          name="partySize"
          min="1"
          required
          type="number"
          defaultValue={partySize}
        />
      </label>
      <label htmlFor={`${bookingId}-notes`}>
        Notes
        <input id={`${bookingId}-notes`} name="notes" defaultValue={notes ?? ""} />
      </label>
      <div className="form-actions">
        <button type="submit" disabled={formState !== "idle"}>
          {formState === "submitting" ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={onCancel}
          disabled={formState !== "idle"}
        >
          Close
        </button>
      </div>
      {message ? <p className="success">{message}</p> : null}
      {errorMessage ? <p className="error">{errorMessage}</p> : null}
    </form>
  );
}

async function errorMessageFromResponse(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);

  if (isErrorPayload(payload) && payload.error === "outside_opening_hours") {
    return "Booking is outside opening hours.";
  }

  if (isErrorPayload(payload) && payload.error === "booking_not_amendable") {
    return "This booking can no longer be edited.";
  }

  return "Could not update booking. Please check the details and try again.";
}

function formatDateTimeForInputs(
  startsAt: string,
  timeZone: string,
): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(new Date(startsAt));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

function isErrorPayload(payload: unknown): payload is { error: string } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  );
}
