"use server";

import { limited, TOO_MANY } from "@/lib/ratelimit";
import { and, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser, requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { APPT_PURPOSES, APPT_SLOTS, apptDateOk } from "@/lib/appointments";
import { storeOptions } from "@/lib/stores";

const Schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"),
  mode: z.enum(["video", "store"]),
  purpose: z.enum(APPT_PURPOSES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  slot: z.enum(APPT_SLOTS, { error: "Pick a time" }),
  notes: z.string().trim().max(300).default(""),
  store: z.string().trim().max(200).default(""),
});

/** Slots already held (requested or confirmed) on a date, per mode. */
export async function takenSlots(date: string, mode: "video" | "store", store = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const rows = await (await getDb())
    .select({ slot: s.appointments.slot })
    .from(s.appointments)
    .where(and(eq(s.appointments.date, date), eq(s.appointments.mode, mode), ...(mode === "store" ? [eq(s.appointments.store, store)] : []), inArray(s.appointments.status, ["requested", "confirmed"])));
  return rows.map((r) => r.slot);
}

export async function bookAppointment(input: z.input<typeof Schema>): Promise<{ error?: string; ok?: boolean }> {
  const p = Schema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0].message };
  if (await limited("appt", 5, 3600)) return { error: TOO_MANY };
  const d = p.data;
  if (!apptDateOk(d.date)) return { error: "Pick a date from tomorrow up to 45 days ahead (we're closed on Sundays)." };
  const store = d.mode === "store" ? d.store : "";
  if (d.mode === "store") {
    const opts = await storeOptions();
    if (!opts.length) return { error: "Store visits aren't available right now. Please book a video call." };
    if (!opts.includes(store)) return { error: "Please choose a store" };
  }
  const db = await getDb();
  const phone = "+91" + d.phone;
  const open = await db
    .select({ id: s.appointments.id })
    .from(s.appointments)
    .where(and(eq(s.appointments.phone, phone), inArray(s.appointments.status, ["requested", "confirmed"])));
  if (open.length >= 3) return { error: "You already have 3 upcoming appointments. Please cancel one or message us." };
  if ((await takenSlots(d.date, d.mode, store)).includes(d.slot)) return { error: "That time was just taken. Please pick another slot." };
  const u = await getUser();
  await db.insert(s.appointments).values({ userId: u?.id ?? null, name: d.name, phone, mode: d.mode, purpose: d.purpose, date: d.date, slot: d.slot, notes: d.notes, store });
  const { notify, notifyStaff } = await import("@/lib/notify");
  const what = d.mode === "video" ? "video call" : "store visit";
  await notify({
    event: "appointment_requested",
    phone,
    optional: true,
    email: u?.email || null,
    subject: "We have your appointment request",
    text: `Hi ${d.name.split(" ")[0]}, thank you for booking a ${what} with GeetVastra for ${d.date} at ${d.slot}. We'll confirm it shortly on WhatsApp.`,
  });
  await notifyStaff({
    event: "appointment",
    subject: `New ${what} request: ${d.date} ${d.slot}`,
    text: `${d.name} (${phone}) wants a ${what} on ${d.date} at ${d.slot} for ${d.purpose}.${store ? " Store: " + store + "." : ""}${d.notes ? ` Notes: "${d.notes}"` : ""}`,
    path: "/admin/appointments",
  });
  revalidatePath("/admin/appointments");
  return { ok: true };
}

export async function myAppointments() {
  const u = await getUser();
  if (!u) return [];
  return (await getDb()).select().from(s.appointments).where(eq(s.appointments.userId, u.id)).orderBy(desc(s.appointments.date)).limit(10);
}

export async function cancelMyAppointment(id: number) {
  const u = await getUser();
  if (!u) return;
  await (await getDb())
    .update(s.appointments)
    .set({ status: "cancelled" })
    .where(and(eq(s.appointments.id, id), eq(s.appointments.userId, u.id), inArray(s.appointments.status, ["requested", "confirmed"])));
  revalidatePath("/appointments");
  revalidatePath("/account/appointments");
}

/* ---------- admin ---------- */
const NEXT: Record<string, string[]> = { requested: ["confirmed", "cancelled"], confirmed: ["done", "cancelled"] };

export async function updateAppointment(id: number, status: "confirmed" | "done" | "cancelled") {
  await requireStaff("messages");
  const db = await getDb();
  const a = await db.query.appointments.findFirst({ where: eq(s.appointments.id, id) });
  if (!a || !NEXT[a.status]?.includes(status)) return;
  await db.update(s.appointments).set({ status }).where(eq(s.appointments.id, id));
  if (status === "confirmed" || status === "cancelled") {
    const { notify } = await import("@/lib/notify");
    await notify({
      event: "appointment_" + status,
      phone: a.phone,
      subject: status === "confirmed" ? "Your appointment is confirmed" : "Your appointment was cancelled",
      text:
        status === "confirmed"
          ? `Hi ${a.name.split(" ")[0]}, your ${a.mode === "video" ? "video call" : "store visit"} with GeetVastra on ${a.date} at ${a.slot} is confirmed.${a.mode === "video" ? " We'll call you on WhatsApp at this time." : a.store ? " Address: " + a.store : ""}`
          : `Hi ${a.name.split(" ")[0]}, your GeetVastra appointment on ${a.date} at ${a.slot} has been cancelled. Book another slot any time on our website.`,
    });
  }
  revalidatePath("/admin/appointments");
}
