"use client";

import { ArrowRight, CalendarCheck, Store, Video } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { bookAppointment, cancelMyAppointment, takenSlots } from "@/app/actions/appointments";
import { APPT_PURPOSES, APPT_SLOTS, apptDateOk, istDate } from "@/lib/appointments";

export function AppointmentForm({ name, phone, stores }: { name: string; phone: string; stores: string[] }) {
  const [mode, setMode] = useState<"video" | "store">("video");
  const [store, setStore] = useState(stores[0] ?? "");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [taken, setTaken] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    setSlot("");
    if (!date) return;
    let live = true;
    takenSlots(date, mode, store).then((t) => live && setTaken(t));
    return () => {
      live = false;
    };
  }, [date, mode, store]);

  if (msg?.ok)
    return (
      <div className="card text-center" data-testid="appt-done">
        <CalendarCheck size={44} className="mx-auto text-[#5A1A2B]" aria-hidden />
        <p className="mt-2 text-xl font-bold">Request received</p>
        <p className="mt-1 text-sm text-[#6E5C57]">
          {mode === "video" ? "Our stylist will WhatsApp you a video-call link" : "We'll confirm your store visit on WhatsApp"} for {new Date(date + "T12:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} at {slot}.
        </p>
      </div>
    );

  const dateErr = date && !apptDateOk(date) ? "Pick a date from tomorrow up to 45 days ahead. We're closed on Sundays." : null;
  return (
    <form
      className="card space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await bookAppointment({
            name: String(fd.get("name") ?? ""),
            phone: String(fd.get("phone") ?? "").replace(/\D/g, "").slice(-10),
            mode,
            purpose: String(fd.get("purpose")) as (typeof APPT_PURPOSES)[number],
            date,
            slot: slot as (typeof APPT_SLOTS)[number],
            notes: String(fd.get("notes") ?? ""),
            store: mode === "store" ? store : "",
          });
          setMsg(r);
          if (r.error && r.error.includes("taken")) takenSlots(date, mode, store).then(setTaken);
        });
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["video", "Video call", "From anywhere, 30 min", Video],
            ["store", "Store visit", stores.length ? (stores.length === 1 ? stores[0] : `${stores.length} locations`) : "Not available yet", Store],
          ] as const
        ).map(([k, t, d, Icon]) => (
          <button
            key={k}
            type="button"
            disabled={k === "store" && !stores.length}
            onClick={() => setMode(k)}
            className={"rounded-2xl p-4 text-left ring-2 transition disabled:opacity-40 " + (mode === k ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-white ring-black/5")}
          >
            <p className="flex items-center gap-2 font-semibold">
              <Icon size={17} className="text-[#5A1A2B]" aria-hidden /> {t}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-[#6E5C57]">{d}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {mode === "store" && stores.length > 1 && (
          <label className="sm:col-span-2">
            <span className="label">Store</span>
            <select value={store} onChange={(e) => setStore(e.target.value)} className="input" data-testid="appt-store">
              {stores.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className="label">Your name</span>
          <input name="name" defaultValue={name} required className="input" />
        </label>
        <label>
          <span className="label">WhatsApp number</span>
          <input name="phone" defaultValue={phone} inputMode="numeric" required placeholder="10-digit mobile" className="input" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">What do you need help with?</span>
          <select name="purpose" className="input">
            {APPT_PURPOSES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Date</span>
          <input type="date" min={istDate(1)} max={istDate(45)} value={date} onChange={(e) => setDate(e.target.value)} required className="input" data-testid="appt-date" />
          {dateErr && <span className="mt-1 block text-xs text-[#B91C1C]">{dateErr}</span>}
        </label>
        <div>
          <span className="label">Time</span>
          <div className="mt-1 grid grid-cols-3 gap-1.5" data-testid="appt-slots">
            {APPT_SLOTS.map((t) => {
              const busy = taken.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!date || !!dateErr || busy}
                  onClick={() => setSlot(t)}
                  className={"rounded-xl px-2 py-2 text-xs font-semibold disabled:opacity-35 " + (slot === t ? "bg-[#2B1018] text-white" : "bg-[#FAF6EF] hover:bg-black/10") + (busy ? " line-through" : "")}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>
        <label className="sm:col-span-2">
          <span className="label">Anything we should know? (optional)</span>
          <textarea name="notes" rows={3} maxLength={300} placeholder="e.g. Looking for a sharara for my sister's mehendi on 12 Feb, budget around ₹20,000" className="input" />
        </label>
      </div>
      {msg?.error && (
        <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]" role="alert">
          {msg.error}
        </p>
      )}
      <button disabled={pending || !date || !slot || !!dateErr} className="btn-pink w-full justify-center disabled:opacity-40">
        {pending ? "Booking…" : "Request appointment"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
      </button>
      <p className="text-center text-xs text-[#A2918B]">Free, no obligation to buy. Mon–Sat, 11 AM to 7 PM.</p>
    </form>
  );
}

export function CancelAppointment({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(() => cancelMyAppointment(id))} className="text-xs font-semibold text-[#A2918B] hover:text-[#B91C1C] disabled:opacity-50">
      {pending ? "Cancelling…" : "Cancel"}
    </button>
  );
}
