import { listBookingsPayload, type AdminBookingSummary } from "@/server/bookings/listBookings";

export type ExportBookingsCsvResponse = {
  filename: string;
  csv: string;
};

const csvHeaders = [
  "Time",
  "Name",
  "Phone",
  "Party Size",
  "Status",
  "Approval Reasons",
  "Notes",
  "Created At",
  "Booking ID",
] as const;

export async function exportBookingsCsvPayload(
  payload: unknown,
): Promise<ExportBookingsCsvResponse> {
  const response = await listBookingsPayload(payload);

  return {
    filename: `${response.business.id}-bookings-${response.date}.csv`,
    csv: bookingsToCsv(response.bookings, response.business.timeZone),
  };
}

export function bookingsToCsv(bookings: AdminBookingSummary[], timeZone: string): string {
  return [
    csvHeaders.map(escapeCsvValue).join(","),
    ...bookings.map((booking) => bookingToCsvRow(booking, timeZone)),
  ].join("\n");
}

function bookingToCsvRow(booking: AdminBookingSummary, timeZone: string): string {
  return [
    formatBookingDateTime(booking.startsAt, timeZone),
    booking.customer.name,
    booking.customer.phoneNumber,
    booking.partySize,
    booking.status.replaceAll("_", " "),
    booking.approvalReasons.join("; "),
    booking.notes ?? "",
    formatBookingDateTime(booking.createdAt, timeZone),
    booking.id,
  ]
    .map(escapeCsvValue)
    .join(",");
}

function formatBookingDateTime(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function escapeCsvValue(value: string | number): string {
  const stringValue = String(value);

  if (!/[",\n\r]/.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replaceAll('"', '""')}"`;
}
