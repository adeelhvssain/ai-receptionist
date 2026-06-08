import type { ApprovalReason, BookingStatus } from "@prisma/client";

import type { BusinessProfile } from "@/lib/businessProfile";
import { prisma } from "@/server/prisma";

export type PersistBookingInput = {
  business: BusinessProfile;
  customer: {
    name: string;
    phoneNumber: string;
  };
  booking: {
    startsAt: Date;
    businessDate: string;
    partySize: number;
    status: BookingStatus;
    approvalReasons: ApprovalReason[];
    notes?: string;
  };
};

export type PersistedBooking = {
  id: string;
  customerId: string;
  businessId: string;
  startsAt: Date;
  businessDate: string;
  partySize: number;
  status: BookingStatus;
  approvalReasons: ApprovalReason[];
  notes: string | null;
  createdAt: Date;
};

export type ListedBooking = PersistedBooking & {
  customer: {
    id: string;
    name: string;
    phoneNumber: string;
  };
};

export type BookingRepository = {
  create(input: PersistBookingInput): Promise<PersistedBooking>;
  getById(input: { businessId: string; bookingId: string }): Promise<ListedBooking | null>;
  listByBusinessDate(input: { businessId: string; businessDate: string }): Promise<ListedBooking[]>;
  updateDetails(input: {
    businessId: string;
    bookingId: string;
    startsAt: Date;
    businessDate: string;
    partySize: number;
    status: BookingStatus;
    approvalReasons: ApprovalReason[];
    notes: string | null;
  }): Promise<ListedBooking>;
  updateStatus(input: {
    businessId: string;
    bookingId: string;
    status: BookingStatus;
  }): Promise<ListedBooking>;
};

const listedBookingSelect = {
  id: true,
  customerId: true,
  businessId: true,
  startsAt: true,
  businessDate: true,
  partySize: true,
  status: true,
  approvalReasons: true,
  notes: true,
  createdAt: true,
  customer: {
    select: {
      id: true,
      name: true,
      phoneNumber: true,
    },
  },
} as const;

export const prismaBookingRepository: BookingRepository = {
  async create(input) {
    const business = await prisma.business.upsert({
      where: {
        id: input.business.id,
      },
      update: {
        name: input.business.name,
        address: input.business.address,
        phoneNumber: input.business.phoneNumber,
        timeZone: input.business.bookingPolicy.timeZone,
      },
      create: {
        id: input.business.id,
        name: input.business.name,
        address: input.business.address,
        phoneNumber: input.business.phoneNumber,
        timeZone: input.business.bookingPolicy.timeZone,
      },
    });

    const customer = await prisma.customer.upsert({
      where: {
        businessId_phoneNumber: {
          businessId: business.id,
          phoneNumber: input.customer.phoneNumber,
        },
      },
      update: {
        name: input.customer.name,
      },
      create: {
        businessId: business.id,
        name: input.customer.name,
        phoneNumber: input.customer.phoneNumber,
      },
    });

    return prisma.booking.create({
      data: {
        businessId: business.id,
        customerId: customer.id,
        startsAt: input.booking.startsAt,
        businessDate: input.booking.businessDate,
        partySize: input.booking.partySize,
        status: input.booking.status,
        approvalReasons: input.booking.approvalReasons,
        notes: input.booking.notes,
      },
      select: {
        id: true,
        customerId: true,
        businessId: true,
        startsAt: true,
        businessDate: true,
        partySize: true,
        status: true,
        approvalReasons: true,
        notes: true,
        createdAt: true,
      },
    });
  },

  async getById(input) {
    return prisma.booking.findFirst({
      where: {
        id: input.bookingId,
        businessId: input.businessId,
      },
      select: listedBookingSelect,
    });
  },

  async listByBusinessDate(input) {
    return prisma.booking.findMany({
      where: {
        businessId: input.businessId,
        businessDate: input.businessDate,
      },
      orderBy: [
        {
          startsAt: "asc",
        },
        {
          createdAt: "asc",
        },
      ],
      select: listedBookingSelect,
    });
  },

  async updateStatus(input) {
    return prisma.booking.update({
      where: {
        id: input.bookingId,
        businessId: input.businessId,
      },
      data: {
        status: input.status,
      },
      select: listedBookingSelect,
    });
  },

  async updateDetails(input) {
    return prisma.booking.update({
      where: {
        id: input.bookingId,
        businessId: input.businessId,
      },
      data: {
        startsAt: input.startsAt,
        businessDate: input.businessDate,
        partySize: input.partySize,
        status: input.status,
        approvalReasons: input.approvalReasons,
        notes: input.notes,
      },
      select: listedBookingSelect,
    });
  },
};
