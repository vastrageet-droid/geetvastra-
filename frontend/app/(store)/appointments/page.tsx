import { Palette, Ruler, Scissors } from "lucide-react";
import type { Metadata } from "next";
import { cancelMyAppointment, myAppointments } from "@/app/actions/appointments";
import { AppointmentForm } from "@/components/store/appointment-form";
import { getUser } from "@/lib/auth";
import { storeOptions } from "@/lib/stores";

export const metadata: Metadata = {
  title: "Book a styling appointment — GeetVastra",
  description: "Book a free video call or store visit with a GeetVastra stylist for sizing, measurements, wedding looks and custom suits.",
};

const STEPS: [typeof Ruler, string, string][] = [
  [Ruler, "Measure together", "We guide you through every measurement on camera, so a custom fit comes out right the first time."],
  [Palette, "Plan the look", "Colours, fabrics and embroidery for each function, haldi to reception, within your budget."],
  [Scissors, "Customise", "Sleeves, neckline, length, dupatta: we note every change before stitching starts."],
];

export default async function Page() {
  const [u, stores] = await Promise.all([getUser(), storeOptions()]);
  const mine = u ? await myAppointments() : [];
  const upcoming = mine.filter((a) => a.status === "requested" || a.status === "confirmed");
  return (
    <div className="mx-auto mt-10 grid max-w-6xl gap-10 md:grid-cols-[1fr_480px]">
      <div>
        <p className="eyebrow">Free · 30 minutes</p>
        <h1 className="mt-3 text-5xl font-extrabold tracking-tight md:text-6xl">
          Talk to a <span className="grad">stylist.</span>
        </h1>
        <p className="mt-4 max-w-lg text-[#58423F]">Not sure about your size, the right colour, or what to wear to each function? Book a video call or come to the studio. No obligation to buy.</p>
        <ul className="mt-8 space-y-5">
          {STEPS.map(([Icon, t, d]) => (
            <li key={t} className="flex gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-[#5A1A2B]">
                <Icon size={22} aria-hidden />
              </span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-sm text-[#6E5C57]">{d}</p>
              </div>
            </li>
          ))}
        </ul>
        {upcoming.length > 0 && (
          <div className="mt-10">
            <p className="font-bold">Your upcoming appointments</p>
            <ul className="mt-3 space-y-2">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 text-sm">
                  <span>
                    <b>{a.mode === "video" ? "Video call" : "Store visit"}</b> · {new Date(a.date + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, {a.slot}
                    <span className={"ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold " + (a.status === "confirmed" ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FEF3C7] text-[#92400E]")}>{a.status === "confirmed" ? "Confirmed" : "Awaiting confirmation"}</span>
                  </span>
                  <form action={cancelMyAppointment.bind(null, a.id)}>
                    <button className="text-xs font-semibold text-[#A2918B] hover:text-[#B91C1C]">Cancel</button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <AppointmentForm name={u?.name ?? ""} phone={u?.phone ? u.phone.replace(/\D/g, "").slice(-10) : ""} stores={stores} />
    </div>
  );
}
