import { Store, Video } from "lucide-react";
import { asc, desc } from "drizzle-orm";
import { updateAppointment } from "@/app/actions/appointments";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { istDate } from "@/lib/appointments";
import { getDb, schema as s } from "@/lib/db";
import { prettyPhone } from "@/lib/otp";

const BADGE: Record<string, string> = {
  requested: "bg-[#FEF3C7] text-[#92400E]",
  confirmed: "bg-[#DBEAFE] text-[#1E40AF]",
  done: "bg-[#DCFCE7] text-[#166534]",
  cancelled: "bg-[#F2EBE0] text-[#6E5C57]",
};

/** Video-call and store-visit requests from the /appointments page. */
export default async function Page() {
  await requireStaff("messages");
  const rows = await (await getDb()).select().from(s.appointments).orderBy(asc(s.appointments.date), asc(s.appointments.slot), desc(s.appointments.createdAt));
  const today = istDate(0);
  const open = rows.filter((a) => (a.status === "requested" || a.status === "confirmed") && a.date >= today);
  const past = rows.filter((a) => !open.includes(a)).reverse().slice(0, 40);
  const Row = ({ a }: { a: (typeof rows)[number] }) => {
    const wa = `https://wa.me/${a.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Namaste ${a.name}, this is GeetVastra about your ${a.mode === "video" ? "video call" : "store visit"} on ${a.date} at ${a.slot}.`)}`;
    return (
      <tr className="border-t border-black/5 align-top">
        <td className="px-4 py-3 font-semibold whitespace-nowrap">
          {new Date(a.date + "T12:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
          <span className="block text-xs font-normal text-[#6E5C57]">{a.slot}</span>
        </td>
        <td className="px-4 py-3">
          {a.name}
          <a href={wa} target="_blank" rel="noreferrer" className="block text-xs text-[#15803D] hover:underline">
            {prettyPhone(a.phone)} · WhatsApp
          </a>
        </td>
        <td className="px-4 py-3">
          <span className="inline-flex items-center gap-1.5">{a.mode === "video" ? <><Video size={14} aria-hidden /> Video</> : <><Store size={14} aria-hidden /> Store</>}</span>
          <span className="block text-xs text-[#6E5C57]">{a.purpose}</span>
        </td>
        <td className="max-w-xs px-4 py-3 text-xs text-[#58423F]">{a.notes || "—"}</td>
        <td className="px-4 py-3">
          <span className={"rounded-full px-2 py-0.5 text-[11px] font-bold capitalize " + BADGE[a.status]}>{a.status}</span>
          <span className="mt-1 block text-[11px] text-[#A2918B]">{dt(a.createdAt)}</span>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {a.status === "requested" && (
              <ActionButton action={updateAppointment.bind(null, a.id, "confirmed")} className="bg-[#2B1018] text-white">
                Confirm
              </ActionButton>
            )}
            {a.status === "confirmed" && <ActionButton action={updateAppointment.bind(null, a.id, "done")}>Mark done</ActionButton>}
            {(a.status === "requested" || a.status === "confirmed") && (
              <ActionButton action={updateAppointment.bind(null, a.id, "cancelled")} confirm="Cancel this appointment?">
                Cancel
              </ActionButton>
            )}
          </div>
        </td>
      </tr>
    );
  };
  const Table = ({ list }: { list: typeof rows }) => (
    <div className="card overflow-x-auto !p-0">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wider text-[#A2918B]">
          <tr>
            {["When", "Customer", "Type", "Notes", "Status", ""].map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((a) => (
            <Row key={a.id} a={a} />
          ))}
        </tbody>
      </table>
      {!list.length && <p className="p-6 text-center text-sm text-[#6E5C57]">Nothing here.</p>}
    </div>
  );
  return (
    <div>
      <PageTitle count={open.length}>Appointments</PageTitle>
      <p className="-mt-3 mb-5 text-sm text-[#6E5C57]">Confirm each request, then send the video link or directions on WhatsApp.</p>
      <Table list={open} />
      <p className="mb-3 mt-10 font-bold">Past & cancelled</p>
      <Table list={past} />
    </div>
  );
}
