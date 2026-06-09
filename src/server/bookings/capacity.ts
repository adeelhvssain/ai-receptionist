import type { BookingStatus } from "@prisma/client";

type CapacityBooking = {
  id: string;
  startsAt: Date;
  partySize: number;
  status: BookingStatus;
};

const capacityRelevantStatuses = new Set<BookingStatus>([
  "confirmed",
  "pending_approval",
  "needs_follow_up",
]);

export type CapacityEvaluationInput = {
  requestedStartsAt: Date;
  requestedPartySize: number;
  existingBookings: CapacityBooking[];
  tableDurationMinutes: number;
  approximateCapacity: number;
  ignoredBookingId?: string;
};

export type CapacityEvaluation = {
  requiresApproval: boolean;
  overlappingPartySize: number;
  projectedPartySize: number;
};

export function evaluateBookingCapacity(input: CapacityEvaluationInput): CapacityEvaluation {
  const overlappingPartySize = input.existingBookings
    .filter((booking) => booking.id !== input.ignoredBookingId)
    .filter((booking) => capacityRelevantStatuses.has(booking.status))
    .filter((booking) =>
      bookingWindowsOverlap({
        leftStartsAt: input.requestedStartsAt,
        rightStartsAt: booking.startsAt,
        tableDurationMinutes: input.tableDurationMinutes,
      }),
    )
    .reduce((total, booking) => total + booking.partySize, 0);
  const projectedPartySize = overlappingPartySize + input.requestedPartySize;

  return {
    requiresApproval: projectedPartySize > input.approximateCapacity,
    overlappingPartySize,
    projectedPartySize,
  };
}

function bookingWindowsOverlap(input: {
  leftStartsAt: Date;
  rightStartsAt: Date;
  tableDurationMinutes: number;
}): boolean {
  const durationMs = input.tableDurationMinutes * 60 * 1000;
  const leftStart = input.leftStartsAt.getTime();
  const leftEnd = leftStart + durationMs;
  const rightStart = input.rightStartsAt.getTime();
  const rightEnd = rightStart + durationMs;

  return leftStart < rightEnd && rightStart < leftEnd;
}
