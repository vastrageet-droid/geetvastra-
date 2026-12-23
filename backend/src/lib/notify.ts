import { after } from "~/http/next";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@gv/db";

/**
 * Customer and staff messages. Every message is written to the notifications outbox, then sent through
 * whichever providers are configured in .env.local:
 *   WhatsApp Cloud API: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, optional WHATSAPP_TEMPLATE (+ WHATSAPP_TEMPLATE_LANG)
 *   SMS (MSG91 Flow):   MSG91_AUTH_KEY, MSG91_TEMPLATE_ID  (template variable: "message")
 *   Email (Resend):     RESEND_API_KEY, EMAIL_FROM
 * Customer WhatsApp messages that can't be sent automatically stay "pending" so staff can send them by
 * hand from Admin → Notifications. Emails go out as branded HTML with a plain-text fallback.
 */
export type Notice = {
  event: string;
  orderId?: number | null;
  phone?: string | null;
  email?: string | null;
  subject: string;
  text: string;
  /** Button in the email (WhatsApp/SMS carry the link inside `text`). */
  cta?: { label: string; url: string } | null;
  /** Email shows the order's line items and totals (loaded from orderId). */
  showOrder?: boolean;
  /** Nice-to-have: skip WhatsApp unless it can be sent automatically (keeps the manual queue for what matters). */
  optional?: boolean;
};

export const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001").replace(/\/$/, "");
export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export const waOn = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
export const smsOn = () => !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
export const mailOn = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const digits = (p: string) => p.replace(/\D/g, "").replace(/^0+/, "");
const intl = (p: string) => {
  const d = digits(p);
  return d.length === 10 ? "91" + d : d;
};

async function sendWhatsApp(to: string, text: string) {
  const tpl = process.env.WHATSAPP_TEMPLATE;
  const body = tpl
    ? { messaging_product: "whatsapp", to: intl(to), type: "template", template: { name: tpl, language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? "en" }, components: [{ type: "body", parameters: [{ type: "text", text }] }] } }
    : { messaging_product: "whatsapp", to: intl(to), type: "text", text: { body: text } };
  const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function sendSms(to: string, text: string) {
  const r = await fetch("https://control.msg91.com/api/v5/flow", {
    method: "POST",
    headers: { authkey: process.env.MSG91_AUTH_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, short_url: "0", recipients: [{ mobiles: intl(to), message: text.slice(0, 300) }] }),
  });
  if (!r.ok) throw new Error(`SMS ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function sendEmail(to: string, subject: string, text: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text, html }),
  });
  if (!r.ok) throw new Error(`Email ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

/* ---------- branded HTML email ---------- */
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Escapes text and turns bare links into anchors. */
const linkify = (v: string) => esc(v).replace(/https?:\/\/[^\s<]+[^\s<.,)]/g, (u) => `<a href="${u}" style="color:#5A1A2B">${u}</a>`);

type OrderView = { number: string; subtotal: number; shipping: number; discount: number; total: number; items: { name: string; variant: string | null; qty: number; price: number; image: string | null }[] };

async function orderView(orderId: number): Promise<OrderView | null> {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, orderId), with: { items: { with: { product: { columns: { images: true } } } } } });
  if (!o) return null;
  // Coupons, tier discount, points and gift cards all show as one "Savings" line.
  const discount = Math.max(0, o.subtotal + o.shipping + o.tax - o.total);
  return { number: o.number, subtotal: o.subtotal, shipping: o.shipping, discount, total: o.total, items: o.items.map((i) => ({ ...i, image: i.product?.images?.[0] ?? null })) };
}

const abs = (src: string | null) => (!src ? "" : /^https?:/.test(src) ? src : SITE() + (src.startsWith("/") ? "" : "/") + src);

export function emailHtml(n: { subject: string; text: string; cta?: Notice["cta"] }, order?: OrderView | null) {
  const paras = n.text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${linkify(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const rows = order
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;border-top:1px solid #EADFCB">
${order.items
  .map(
    (i) => `<tr><td style="padding:12px 0;border-bottom:1px solid #EADFCB;width:64px">${i.image ? `<img src="${esc(abs(i.image))}" width="52" height="68" alt="" style="display:block;border-radius:6px;object-fit:cover">` : ""}</td>
<td style="padding:12px 10px;border-bottom:1px solid #EADFCB;font-size:14px"><b>${esc(i.name)}</b>${i.variant ? `<br><span style="color:#7A6660;font-size:12px">${esc(i.variant)}</span>` : ""}<br><span style="color:#7A6660;font-size:12px">Qty ${i.qty}</span></td>
<td align="right" style="padding:12px 0;border-bottom:1px solid #EADFCB;font-size:14px;white-space:nowrap">${inr(i.price * i.qty)}</td></tr>`,
  )
  .join("")}
<tr><td></td><td style="padding:10px 10px 2px;font-size:13px;color:#7A6660">Subtotal</td><td align="right" style="padding:10px 0 2px;font-size:13px">${inr(order.subtotal)}</td></tr>
${order.discount ? `<tr><td></td><td style="padding:2px 10px;font-size:13px;color:#7A6660">Savings</td><td align="right" style="padding:2px 0;font-size:13px">−${inr(order.discount)}</td></tr>` : ""}
<tr><td></td><td style="padding:2px 10px;font-size:13px;color:#7A6660">Shipping</td><td align="right" style="padding:2px 0;font-size:13px">${order.shipping ? inr(order.shipping) : "Free"}</td></tr>
<tr><td></td><td style="padding:8px 10px;font-size:15px"><b>Total</b></td><td align="right" style="padding:8px 0;font-size:15px"><b>${inr(order.total)}</b></td></tr>
</table>`
    : "";
  const button = n.cta
    ? `<p style="margin:22px 0 6px"><a href="${esc(n.cta.url)}" style="display:inline-block;background:#5A1A2B;color:#F6EFE4;text-decoration:none;font-weight:600;padding:12px 26px;border-radius:999px;font-size:14px">${esc(n.cta.label)}</a></p>`
    : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(n.subject)}</title></head>
<body style="margin:0;background:#F6EFE4;font-family:Georgia,'Times New Roman',serif;color:#2B1018">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6EFE4;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFDF9;border-radius:14px;overflow:hidden;border:1px solid #EADFCB">
<tr><td align="center" style="background:#3A0F1B;padding:22px 20px;border-bottom:3px solid #D4B06A"><img src="${SITE()}/brand/wordmark-dark.png" height="34" alt="GeetVastra" style="display:block;height:34px;width:auto"></td></tr>
<tr><td style="padding:28px 28px 20px;font-family:Arial,Helvetica,sans-serif;font-size:15px">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:normal;font-size:22px;color:#3A0F1B">${esc(n.subject)}</h1>
${paras}${rows}${button}
</td></tr>
<tr><td style="padding:16px 28px 22px;background:#FAF6EF;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#7A6660;line-height:1.6">
Handcrafted salwar suits · <a href="${SITE()}" style="color:#5A1A2B">${esc(SITE().replace(/^https?:\/\//, ""))}</a><br>Reply to this email if you need anything; a real person reads it.
</td></tr></table></td></tr></table></body></html>`;
}

/* ---------- sending ---------- */
type Row = typeof s.notifications.$inferSelect;

async function deliver(row: Row, n: Pick<Notice, "subject" | "text" | "cta" | "showOrder" | "orderId">) {
  if (row.channel === "whatsapp") await sendWhatsApp(row.to, n.text);
  else if (row.channel === "sms") await sendSms(row.to, n.text);
  else await sendEmail(row.to, n.subject, n.text, emailHtml(n, n.showOrder && n.orderId ? await orderView(n.orderId) : null));
}

async function run(saved: Row[], n: Notice) {
  const db = await getDb();
  const work = async () => {
    for (const row of saved) {
      if (row.channel === "whatsapp" && !waOn()) continue; // stays pending for a manual send
      try {
        await deliver(row, n);
        await db.update(s.notifications).set({ status: "sent", error: null }).where(eq(s.notifications.id, row.id));
      } catch (e) {
        await db
          .update(s.notifications)
          .set({ status: "failed", error: e instanceof Error ? e.message : String(e) })
          .where(eq(s.notifications.id, row.id));
      }
    }
  };
  try {
    after(work);
  } catch {
    // outside a request (e.g. seeding): send inline
    await work();
  }
}

/** Queue a customer message; providers are called after the response is sent so checkout never waits on them. */
export async function notify(n: Notice) {
  const db = await getDb();
  const rows: (typeof s.notifications.$inferInsert)[] = [];
  if (n.phone && (!n.optional || waOn())) rows.push({ channel: "whatsapp", to: n.phone, event: n.event, orderId: n.orderId ?? null, body: n.text });
  if (n.phone && smsOn()) rows.push({ channel: "sms", to: n.phone, event: n.event, orderId: n.orderId ?? null, body: n.text });
  if (n.email && mailOn()) rows.push({ channel: "email", to: n.email, event: n.event, orderId: n.orderId ?? null, body: `${n.subject}\n\n${n.text}` });
  if (!rows.length) return;
  await run(await db.insert(s.notifications).values(rows).returning(), n);
}

/** Phone or email, as typed into "notify me" style forms. */
export function contactTarget(contact: string) {
  return contact.includes("@") ? { email: contact, phone: null } : { phone: contact, email: null };
}

/**
 * Alerts for the shop owner: new orders, return requests, messages, appointment requests, low stock.
 * Sent to Settings → Alerts (falling back to the store email / phone). Only automatic channels are used,
 * so owner alerts never pile up in the manual WhatsApp queue; the admin sidebar badges are the fallback.
 */
export async function notifyStaff(a: { event: string; subject: string; text: string; orderId?: number | null; path?: string }) {
  const db = await getDb();
  const set = await db.select().from(s.settings).where(inArray(s.settings.key, ["support", "store"]));
  const m = Object.fromEntries(set.map((r) => [r.key, r.value as Record<string, unknown>]));
  const sup = m.support ?? {};
  if (sup.staffAlerts === false) return;
  const email = String(sup.alertEmail || m.store?.email || "").trim();
  const phone = String(sup.alertPhone || m.store?.phone || "").trim();
  const url = SITE() + (a.path ?? "/admin");
  const text = `${a.text}\n\nOpen in admin: ${url}`;
  const event = "staff_" + a.event;
  const rows: (typeof s.notifications.$inferInsert)[] = [];
  if (email && mailOn()) rows.push({ channel: "email", to: email, event, orderId: a.orderId ?? null, body: `${a.subject}\n\n${text}` });
  if (phone && waOn()) rows.push({ channel: "whatsapp", to: phone, event, orderId: a.orderId ?? null, body: text });
  else if (phone && smsOn()) rows.push({ channel: "sms", to: phone, event, orderId: a.orderId ?? null, body: text });
  if (!rows.length) return;
  await run(await db.insert(s.notifications).values(rows).returning(), { event, subject: `[GeetVastra] ${a.subject}`, text, cta: { label: "Open in admin", url } });
}

/** Retry a failed or pending outbox message through its provider (admin button). */
export async function resend(id: number) {
  const db = await getDb();
  const row = await db.query.notifications.findFirst({ where: eq(s.notifications.id, id) });
  if (!row) return { error: "Message not found." };
  const on = row.channel === "whatsapp" ? waOn() : row.channel === "sms" ? smsOn() : mailOn();
  if (!on) return { error: `${row.channel === "email" ? "Email" : row.channel === "sms" ? "SMS" : "WhatsApp"} isn't connected yet.` };
  const [subject, ...rest] = row.channel === "email" ? row.body.split("\n\n") : ["GeetVastra", row.body];
  try {
    await deliver(row, { subject, text: row.channel === "email" ? rest.join("\n\n") : row.body, orderId: row.orderId, showOrder: row.event === "order_placed" });
    await db.update(s.notifications).set({ status: "sent", error: null }).where(eq(s.notifications.id, id));
    return { ok: "Sent." };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await db.update(s.notifications).set({ status: "failed", error }).where(eq(s.notifications.id, id));
    return { error };
  }
}

/* ---------- message templates ---------- */
type O = { id: number; number: string; total: number; email: string; address: { name: string; phone: string }; tracking?: string | null };
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";
const first = (o: O) => firstName(o.address.name);
const track = (o: O) => `${SITE()}/account/orders/${o.number}`;

export function orderPlacedNotice(o: O, paid: boolean): Notice {
  return {
    event: "order_placed",
    orderId: o.id,
    phone: o.address.phone,
    email: o.email || null,
    subject: `Order ${o.number} received`,
    text: `Hi ${first(o)}, thank you for shopping with GeetVastra! Your order ${o.number} of ${inr(o.total)} is ${paid ? "confirmed and paid" : "placed (pay on delivery)"}. Track it here: ${track(o)}`,
    cta: { label: "Track your order", url: track(o) },
    showOrder: true,
  };
}

const STATUS_LINE: Record<string, string> = {
  confirmed: "is confirmed. Our atelier has started on it.",
  packed: "is stitched, checked and packed.",
  shipped: "is on its way.",
  delivered: "has been delivered. We hope you love it! Tell other shoppers how it fits: you can review each piece from your order page.",
  cancelled: "has been cancelled. Any amount paid will be refunded in 5–7 working days.",
  returned: "return is complete. Your refund is on its way.",
};

export function orderStatusNotice(o: O, status: string): Notice | null {
  const line = STATUS_LINE[status];
  if (!line) return null;
  const extra = status === "shipped" && o.tracking ? ` Tracking: ${o.tracking}.` : "";
  return {
    event: `order_${status}`,
    orderId: o.id,
    phone: o.address.phone,
    email: o.email || null,
    subject: `Order ${o.number}: ${status}`,
    text: `Hi ${first(o)}, your GeetVastra order ${o.number} ${line}${extra} Details: ${track(o)}`,
    cta: { label: status === "delivered" ? "Review your pieces" : "View your order", url: track(o) },
  };
}

/** Messages for each step of a return or exchange. */
export function returnNotice(o: O, r: { type: string }, status: string, extra = ""): Notice {
  const kind = r.type === "exchange" ? "exchange" : "return";
  const lines: Record<string, string> = {
    requested: `we have received your ${kind} request. Our team will review it within 1 working day and arrange a pickup.`,
    approved: `your ${kind} request is approved. A courier will collect the parcel in 2–3 working days; please keep it packed with the tags on.`,
    picked_up: `we have collected your ${kind} parcel. We'll check it within 2 working days.`,
    refunded: kind === "exchange" ? "your exchange is complete. The new piece will be dispatched shortly." : "your return is complete and the refund has been issued.",
    rejected: `we couldn't accept your ${kind} request.`,
  };
  return {
    event: `return_${status}`,
    orderId: o.id,
    phone: o.address.phone,
    email: o.email || null,
    subject: `Your ${kind} for order ${o.number}`,
    text: `Hi ${first(o)}, ${lines[status] ?? `your ${kind} is now ${status.replace("_", " ")}.`}${extra ? " " + extra : ""} Details: ${track(o)}`,
    cta: { label: "View your order", url: track(o) },
    optional: status === "requested",
  };
}

/** Owner alert for a confirmed order (COD placed, or online payment received). */
export function staffOrderAlert(o: O & { paymentMethod: string; items?: { name: string; variant: string | null; qty: number }[] }) {
  const lines = (o.items ?? []).map((i) => `• ${i.name}${i.variant ? ` (${i.variant})` : ""} × ${i.qty}`).join("\n");
  return notifyStaff({
    event: "order_placed",
    orderId: o.id,
    subject: `New order ${o.number} · ${inr(o.total)}`,
    text: `${o.address.name} (${o.address.phone}) placed order ${o.number} for ${inr(o.total)}, ${o.paymentMethod === "cod" ? "cash on delivery" : "paid online"}.${lines ? "\n\n" + lines : ""}`,
    path: `/admin/orders/${o.number}`,
  });
}
