export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const weekdays = [0, 1, 2, 3, 4, 5, 6] as const satisfies readonly Weekday[];

export type OpeningWindow = {
  opensAt: string;
  closesAt: string;
};

export type MonthDay = {
  month: number;
  day: number;
};

export type SpecialEventRules = {
  fixedApprovalDates: MonthDay[];
  requireApprovalOnFridaysInDecember: boolean;
  requireApprovalOnUkMothersDay: boolean;
  requireApprovalOnUkFathersDay: boolean;
};

export type BookingPolicy = {
  timeZone: string;
  openingHours: Partial<Record<Weekday, OpeningWindow>>;
  tableDurationMinutes: number;
  largePartyThreshold: number;
  approximateCapacity: number;
  specialEventRules: SpecialEventRules;
};

export type BusinessFaq = {
  question: string;
  answer: string;
};

export type BusinessProfile = {
  id: string;
  name: string;
  address: string;
  phoneNumber?: string;
  bookingPolicy: BookingPolicy;
  faqs: BusinessFaq[];
};

export const purpleOliveBusinessProfile: BusinessProfile = {
  id: "purple-olive-liverpool",
  name: "Purple Olive Liverpool",
  address: "289 Speke Rd, Hunt's Cross, Liverpool L25 0NN",
  bookingPolicy: {
    timeZone: "Europe/London",
    openingHours: {
      0: { opensAt: "16:30", closesAt: "22:00" },
      1: { opensAt: "17:30", closesAt: "22:30" },
      2: { opensAt: "17:30", closesAt: "22:30" },
      3: { opensAt: "17:30", closesAt: "22:30" },
      4: { opensAt: "17:30", closesAt: "22:30" },
      5: { opensAt: "17:30", closesAt: "22:30" },
      6: { opensAt: "17:30", closesAt: "22:30" },
    },
    tableDurationMinutes: 90,
    largePartyThreshold: 8,
    approximateCapacity: 100,
    specialEventRules: {
      fixedApprovalDates: [
        { month: 1, day: 1 },
        { month: 2, day: 14 },
        { month: 12, day: 25 },
        { month: 12, day: 26 },
        { month: 12, day: 31 },
      ],
      requireApprovalOnFridaysInDecember: true,
      requireApprovalOnUkMothersDay: true,
      requireApprovalOnUkFathersDay: true,
    },
  },
  faqs: [
    {
      question: "Where are you located?",
      answer: "Purple Olive Liverpool is at 289 Speke Rd, Hunt's Cross, Liverpool L25 0NN.",
    },
    {
      question: "Do you have parking?",
      answer: "There is some free onsite parking and a paid car park opposite.",
    },
    {
      question: "Is the food halal?",
      answer: "All food is halal.",
    },
    {
      question: "Do you offer takeaway?",
      answer: "Takeaway is collection only.",
    },
    {
      question: "Do you deliver?",
      answer: "Delivery is not available.",
    },
  ],
};
