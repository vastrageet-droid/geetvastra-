import { CalendarDays, MapPin, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { myAppointments } from "@/app/actions/appointments";
import { CancelAppointment } from "@/components/store/appointment-form";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "My appointments — GeetVastra", robots: { index: false } };

export default async function Page() {
  await requireUser("/account/appointments");
  const list = await myAppointments();
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-lg font-bold"><CalendarDays size={18} aria-hidden /> Appointments</p>
        <Link href="/appointments" className="text-sm font-semibold text-[#5A1A2B]">Book a new one</Link>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[#6E5C57]">No appointments yet. Book a free video call or store visit with our stylists.</p>
      ) : (
        <ul className="divide-y divide-black/5 text-sm" data-testid="my-appointments">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                <b className="inline-flex items-center gap-1.5">
                  {a.mode === "video" ? <Video size={14} aria-hidden /> : <MapPin size={14} aria-hidden />}
                  {a.date.split("-").reverse().join("/")} · {a.slot}
                </b>
                <span className="block text-xs text-[#6E5C57]">
                  {a.purpose} · {a.mode === "video" ? "Video call" : `Store visit${a.store ? ` · ${a.store}` : ""}`}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-bold capitalize">{a.status}</span>
                {(a.status === "requested" || a.status === "confirmed") && <CancelAppointment id={a.id} />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
