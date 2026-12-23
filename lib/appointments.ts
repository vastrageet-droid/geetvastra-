export const APPT_PURPOSES = ["Styling help", "Size & measurements", "Wedding / bridal", "Bridesmaids & group order", "Custom design"] as const;
export const APPT_SLOTS = ["11:00 AM", "12:30 PM", "2:00 PM", "3:30 PM", "5:00 PM", "6:30 PM"] as const;

/** YYYY-MM-DD in India time. */
export function istDate(offsetDays = 0) {
  const d = new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Bookable: tomorrow up to 45 days ahead, not a Sunday. */
export function apptDateOk(date: string) {
  if (date < istDate(1) || date > istDate(45)) return false;
  return new Date(date + "T12:00:00Z").getUTCDay() !== 0;
}
