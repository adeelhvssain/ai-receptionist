export function formatDateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const year = parseRequiredPart(values.year, "year");
  const month = parseRequiredPart(values.month, "month");
  const day = parseRequiredPart(values.day, "day");

  return `${year}-${month}-${day}`;
}

function parseRequiredPart(value: string | undefined, partName: string): string {
  if (!value) {
    throw new Error(`Could not parse ${partName}`);
  }

  return value;
}
