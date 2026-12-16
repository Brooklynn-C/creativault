export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return iso(new Date(y, m - 1, d + n));
}

export function prettyDate(day: string | null | undefined) {
  if (!day) return "";
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Card-giving holidays shown on the calendar for a given year. */
export function holidays(year: number) {
  const nthSunday = (month: number, n: number) => {
    const first = new Date(year, month - 1, 1);
    return iso(new Date(year, month - 1, 1 + ((7 - first.getDay()) % 7) + 7 * (n - 1)));
  };
  return [
    { name: "New Year's Day", day: `${year}-01-01` },
    { name: "Valentine's Day", day: `${year}-02-14` },
    { name: "Mother's Day", day: nthSunday(5, 2) },
    { name: "Father's Day", day: nthSunday(6, 3) },
    { name: "Veterans Day", day: `${year}-11-11` },
    { name: "Christmas Eve", day: `${year}-12-24` },
    { name: "Christmas", day: `${year}-12-25` },
    { name: "New Year's Eve", day: `${year}-12-31` },
  ];
}
