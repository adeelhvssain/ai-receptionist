"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

type CreateBookingFormProps = {
  defaultDate: string;
};

type FormState = "idle" | "submitting";

export function CreateBookingForm({ defaultDate }: CreateBookingFormProps) {
  const router = useRouter();
  const [formState, setFormState] = useState<FormState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormState("submitting");
    setMessage(null);
    setErrorMessage(null);

    const formData = new FormData(form);
    const startsAt = `${formData.get("date")}T${formData.get("time")}:00`;

    try {
      const response = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName: formData.get("customerName"),
          phoneNumber: formData.get("phoneNumber"),
          partySize: Number(formData.get("partySize")),
          startsAt,
          notes: formData.get("notes") || undefined,
        }),
      });

      if (!response.ok) {
        setErrorMessage(await errorMessageFromResponse(response));
        return;
      }

      const payload: unknown = await response.json();
      const status = bookingStatusFromPayload(payload);
      setMessage(
        status === "pending_approval"
          ? "Booking saved for approval."
          : "Booking confirmed and saved.",
      );
      form.reset();
      router.refresh();
    } finally {
      setFormState("idle");
    }
  }

  return (
    <form className="create-booking-form" onSubmit={(event) => void submitBooking(event)}>
      <h2>Add booking</h2>
      <label htmlFor="customerName">
        Name
        <input id="customerName" name="customerName" required />
      </label>
      <label htmlFor="phoneNumber">
        Phone
        <input id="phoneNumber" name="phoneNumber" required type="tel" />
      </label>
      <label htmlFor="partySize">
        Party size
        <input id="partySize" name="partySize" min="1" required type="number" />
      </label>
      <label htmlFor="date">
        Date
        <input id="date" name="date" required type="date" defaultValue={defaultDate} />
      </label>
      <label htmlFor="time">
        Time
        <input id="time" name="time" required type="time" />
      </label>
      <label htmlFor="notes">
        Notes
        <input id="notes" name="notes" />
      </label>
      <button type="submit" disabled={formState !== "idle"}>
        {formState === "submitting" ? "Saving..." : "Save booking"}
      </button>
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

  return "Could not save booking. Please check the details and try again.";
}

function bookingStatusFromPayload(payload: unknown): string | undefined {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "booking" in payload &&
    typeof payload.booking === "object" &&
    payload.booking !== null &&
    "status" in payload.booking &&
    typeof payload.booking.status === "string"
  ) {
    return payload.booking.status;
  }

  return undefined;
}

function isErrorPayload(payload: unknown): payload is { error: string } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  );
}
