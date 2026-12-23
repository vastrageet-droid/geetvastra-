import { count, desc } from "drizzle-orm";
import { deleteMessage, setMessageRead } from "@/app/actions/admin";
import { PageTitle, dtt } from "@/components/admin/table";
import { ActionButton } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export default async function Page() {
  await requireStaff("messages");
  const db = await getDb();
  const [msgs, subs, [{ n }]] = await Promise.all([
    db.select().from(s.messages).orderBy(desc(s.messages.createdAt)).limit(100),
    db.select().from(s.subscribers).orderBy(desc(s.subscribers.createdAt)).limit(200),
    db.select({ n: count() }).from(s.subscribers),
  ]);
  return (
    <div>
      <PageTitle count={msgs.length}>Messages</PageTitle>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {msgs.map((m) => (
            <div key={m.id} className={"card !p-5 " + (m.read ? "opacity-70" : "ring-2 ring-[#5A1A2B]/20")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {!m.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#5A1A2B]" />}
                  {m.subject || "(no subject)"}
                </p>
                <span className="text-xs text-[#A2918B]">{dtt(m.createdAt)}</span>
              </div>
              <p className="mt-1 text-xs text-[#6E5C57]">
                {m.name} · <a href={`mailto:${m.email}`} className="hover:text-[#5A1A2B]">{m.email}</a>
              </p>
              <p className="mt-3 whitespace-pre-line text-sm text-[#3F2A2C]">{m.body}</p>
              <div className="mt-3 flex gap-2">
                <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject || "Your message to GeetVastra"))}`} className="rounded-full bg-[#2B1018] px-3 py-1.5 text-xs font-semibold text-white">
                  Reply by email
                </a>
                <ActionButton action={setMessageRead.bind(null, m.id, !m.read)}>{m.read ? "Mark unread" : "Mark read"}</ActionButton>
                <ActionButton action={deleteMessage.bind(null, m.id)} confirm="Delete this message?" className="text-[#B91C1C]">
                  Delete
                </ActionButton>
              </div>
            </div>
          ))}
          {!msgs.length && <p className="card text-center text-[#6E5C57]">Inbox is empty.</p>}
        </div>
        <div className="card h-fit">
          <div className="flex items-center justify-between">
            <p className="font-bold">Newsletter subscribers</p>
            <span className="text-sm text-[#6E5C57]">{n}</span>
          </div>
          <ul className="mt-3 max-h-96 space-y-1 overflow-y-auto text-sm">
            {subs.map((x) => (
              <li key={x.email} className="flex justify-between gap-2">
                <span className="truncate">{x.email}</span>
                <span className="shrink-0 text-xs text-[#A2918B]">{x.createdAt.toLocaleDateString("en-IN")}</span>
              </li>
            ))}
            {!subs.length && <li className="text-[#6E5C57]">No subscribers yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
