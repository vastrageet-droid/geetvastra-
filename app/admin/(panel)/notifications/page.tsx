import { MessageCircle } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { markNotificationSent, retryNotification } from "@/app/actions/admin-extra";
import { PageTitle, dtt } from "@/components/admin/table";
import { ActionButton } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const ENV: [string, string, boolean][] = [
  ["WhatsApp Cloud API", "WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID", !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)],
  ["SMS (MSG91)", "MSG91_AUTH_KEY, MSG91_TEMPLATE_ID", !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID)],
  ["Email (Resend)", "RESEND_API_KEY, EMAIL_FROM", !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)],
];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("orders");
  const { status } = await searchParams;
  const st = status === "pending" || status === "failed" || status === "sent" ? status : null;
  const db = await getDb();
  const rows = await db
    .select({ n: s.notifications, number: s.orders.number })
    .from(s.notifications)
    .leftJoin(s.orders, eq(s.orders.id, s.notifications.orderId))
    .where(st ? eq(s.notifications.status, st) : undefined)
    .orderBy(desc(s.notifications.createdAt))
    .limit(150);
  return (
    <div>
      <PageTitle count={rows.length}>Notifications</PageTitle>
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {ENV.map(([name, keys, on]) => (
          <div key={name} className="card !p-4 text-sm">
            <p className="flex items-center justify-between font-semibold">
              {name}
              <span className={"rounded-full px-2 py-0.5 text-[10px] font-bold " + (on ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F2EBE0] text-[#3F2A2C]")}>{on ? "Connected" : "Not set up"}</span>
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#A2918B]">{keys}</p>
          </div>
        ))}
      </div>
      <p className="mb-3 text-sm text-[#6E5C57]">Every customer and owner message is logged here. Until WhatsApp is connected, customer WhatsApp messages wait as &quot;pending&quot;: open one in WhatsApp, send it, then mark it sent. Failed messages can be retried once the provider is connected.</p>
      <div className="mb-4 flex gap-2 text-sm">
        {[null, "pending", "failed", "sent"].map((x) => (
          <a key={x ?? "all"} href={x ? `?status=${x}` : "?"} className={"rounded-full px-3 py-1 font-semibold capitalize " + (st === x ? "bg-[#2B1018] text-white" : "bg-white")}>
            {x ?? "All"}
          </a>
        ))}
      </div>
      <div className="space-y-2" data-testid="notification-list">
        {rows.map(({ n, number }) => {
          const wa = `https://wa.me/${n.to.replace(/\D/g, "")}?text=${encodeURIComponent(n.body)}`;
          return (
            <div key={n.id} className="card flex flex-wrap items-start gap-4 !p-4 text-sm">
              <div className="w-40 shrink-0">
                <p className="font-semibold capitalize">{n.channel}</p>
                <p className="text-xs text-[#6E5C57]">{n.to}</p>
                <p className="text-xs text-[#A2918B]">{dtt(n.createdAt)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#A2918B]">
                  {n.event.replace(/_/g, " ")}
                  {number && ` · ${number}`}
                </p>
                <p className="mt-1 whitespace-pre-line text-[#3F2A2C]">{n.body}</p>
                {n.error && <p className="mt-1 text-xs text-[#B91C1C]">{n.error}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize " + (n.status === "sent" ? "bg-[#DCFCE7] text-[#166534]" : n.status === "failed" ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-[#FEF3C7] text-[#92400E]")}>{n.status}</span>
                {n.status !== "sent" && n.channel === "whatsapp" && (
                  <>
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                      <MessageCircle size={13} aria-hidden /> Open in WhatsApp
                    </a>
                    <ActionButton action={markNotificationSent.bind(null, n.id)}>Mark sent</ActionButton>
                  </>
                )}
                {n.status !== "sent" && ENV.find(([name]) => name.toLowerCase().includes(n.channel === "sms" ? "sms" : n.channel))?.[2] && (
                  <ActionButton action={retryNotification.bind(null, n.id)}>Retry</ActionButton>
                )}
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="card text-center text-[#6E5C57]">No messages yet.</p>}
      </div>
    </div>
  );
}
