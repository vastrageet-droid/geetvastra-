"use client";

import { shrinkPhoto } from "@/lib/shrink-photo";
import { ArrowRight, Camera, RotateCcw, ThumbsUp, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { markHelpful, notifyWhenBack, requestReturn } from "@/app/actions/store";
import { useCart } from "@/components/cart";
import { localWish, onWishChange, pushRecent, recentSlugs } from "@/lib/client/wish";
import { RETURN_REASONS } from "@/lib/returns";
import { ProductCard, type CardProduct } from "./ui";

function useCards(query: string | null) {
  const [items, setItems] = useState<CardProduct[] | null>(null);
  useEffect(() => {
    if (query === null) return;
    if (!query) return setItems([]);
    const ctl = new AbortController();
    fetch(`/api/products?${query}`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((d) => setItems(d.items))
      .catch(() => {});
    return () => ctl.abort();
  }, [query]);
  return items;
}

/* ------------------------------------------------------------------ */
/* Wishlist for visitors who haven't logged in (kept on the device)     */
/* ------------------------------------------------------------------ */
export function GuestWishlist() {
  const [ids, setIds] = useState<number[] | null>(null);
  useEffect(() => {
    const read = () => setIds(localWish());
    read();
    return onWishChange(read);
  }, []);
  const items = useCards(ids === null ? null : ids.length ? `ids=${ids.join(",")}` : "");
  if (items === null) return <div className="card mt-8 h-40 animate-pulse" />;
  const shown = items.filter((p) => ids?.includes(p.id));
  return (
    <>
      <p className="mt-2 text-sm text-[#6E5C57]">
        {shown.length} saved silk{shown.length === 1 ? "" : "s"} on this device ·{" "}
        <Link href="/login?next=/wishlist" className="font-semibold text-[#5A1A2B]">
          Log in
        </Link>{" "}
        to keep them on every device.
      </p>
      {shown.length === 0 ? (
        <div className="card mt-8 text-center">
          <p className="text-lg font-semibold">Nothing saved yet.</p>
          <p className="mt-1 text-sm text-[#6E5C57]">Tap the heart on any suit to keep it here.</p>
          <Link href="/shop" className="btn-pink mt-5">
            Explore suits <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((p, i) => (
            <ProductCard key={p.id} p={p} wished i={i} />
          ))}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Recently viewed (records the current product, shows the others)      */
/* ------------------------------------------------------------------ */
export function RecentlyViewed({ current, wished = [] }: { current?: string; wished?: number[] }) {
  const [q, setQ] = useState<string | null>(null);
  useEffect(() => {
    const list = recentSlugs().filter((s) => s !== current).slice(0, 8);
    if (current) pushRecent(current);
    setQ(list.length ? `slugs=${list.join(",")}` : "");
  }, [current]);
  const items = useCards(q);
  if (!items?.length) return null;
  return (
    <section className="mt-20">
      <h2 className="text-2xl font-bold">
        Recently <span className="grad">viewed</span>
      </h2>
      <div className="mt-6 flex snap-x gap-5 overflow-x-auto pb-4 [scrollbar-width:thin]">
        {items.map((p, i) => (
          <div key={p.id} className="w-44 shrink-0 snap-start md:w-56">
            <ProductCard p={p} wished={wished.includes(p.id)} i={i} />
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Sold out → "Notify me"                                               */
/* ------------------------------------------------------------------ */
export function NotifyMe({ productId, contact }: { productId: number; contact?: string | null }) {
  const [value, setValue] = useState(contact ?? "");
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (msg?.ok) return <p className="rounded-2xl bg-[#ECFDF5] p-4 text-sm text-[#065F46]">{msg.text}</p>;
  return (
    <form
      className="rounded-2xl bg-[#FFF7ED] p-4 ring-1 ring-[#FDBA74]/40"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await notifyWhenBack(productId, value);
          setMsg(r.ok ? { ok: true, text: "Done! We'll let you know the moment it's back on the loom." } : { text: r.error ?? "Something went wrong" });
        });
      }}
    >
      <p className="text-sm font-semibold">This one is sold out. Want a heads-up when it&apos;s back?</p>
      <div className="mt-2 flex gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Mobile number or email" className="min-w-0 flex-1 rounded-full bg-white px-4 py-2 text-sm outline-none ring-1 ring-black/10" aria-label="Mobile number or email" />
        <button disabled={pending} className="rounded-full bg-[#2A0B14] px-4 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? "…" : "Notify me"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs text-[#B91C1C]">{msg.text}</p>}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Reviews: "Helpful"                                                    */
/* ------------------------------------------------------------------ */
export function HelpfulButton({ id, count }: { id: number; count: number }) {
  const [n, setN] = useState(count);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <button
      disabled={done || pending}
      onClick={() =>
        start(async () => {
          const r = await markHelpful(id);
          if (r.helpful != null) setN(r.helpful);
          setDone(true);
        })
      }
      className="rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-[#58423F] hover:bg-black/10 disabled:opacity-60"
    >
      <ThumbsUp size={13} className="inline-block -mt-0.5" aria-hidden /> Helpful{n > 0 ? ` (${n})` : ""}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Floating WhatsApp chat                                                */
/* ------------------------------------------------------------------ */
export function WhatsAppButton({ number }: { number: string }) {
  const digits = number.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const href = `https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent("Hi GeetVastra, I have a question about a suit.")}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-20 right-5 z-[80] grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-8px_rgba(37,211,102,0.7)] transition-transform hover:scale-110"
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z" />
      </svg>
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Order page: return / exchange request, buy again                     */
/* ------------------------------------------------------------------ */
export function ReturnRequest({ number, days }: { number: string; days: number }) {
  const [open, setOpen] = useState(false);
  const [s, action, pending] = useActionState(requestReturn, undefined);
  // controlled, so a refused submit (React resets forms after an action) keeps what the customer typed
  const [type, setType] = useState<"return" | "exchange">("return");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  if (s?.ok) return <p className="rounded-2xl bg-[#ECFDF5] p-4 text-sm text-[#065F46]">{s.ok}</p>;
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:ring-black/30">
        Return or exchange
      </button>
    );
  return (
    <form action={action} className="card space-y-3 text-sm">
      <p className="font-bold">Return or exchange</p>
      <p className="text-xs text-[#6E5C57]">Free pickup within {days} days of delivery. Keep the tags on and the piece unworn.</p>
      <input type="hidden" name="number" value={number} />
      <div className="flex gap-2">
        {(["return", "exchange"] as const).map((t) => (
          <label key={t} className="flex cursor-pointer items-center gap-2 rounded-full bg-[#FAF6EF] px-4 py-2 capitalize has-[:checked]:bg-[#F5ECE8] has-[:checked]:ring-2 has-[:checked]:ring-[#5A1A2B]">
            <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="accent-[#5A1A2B]" />
            {t === "return" ? "Refund" : "Exchange"}
          </label>
        ))}
      </div>
      <label className="block">
        <span className="label">Reason</span>
        <select name="reason" required value={reason} onChange={(e) => setReason(e.target.value)} className="input">
          <option value="" disabled>
            Pick a reason
          </option>
          {RETURN_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Anything else? (optional)</span>
        <textarea name="details" rows={2} value={details} onChange={(e) => setDetails(e.target.value)} className="input" />
      </label>
      <ReturnPhotos />
      {s?.error && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-[#B91C1C]">{s.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="btn-pink disabled:opacity-50">
          {pending ? "Sending…" : "Request pickup"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 font-semibold text-[#6E5C57]">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Up to 4 photos, uploaded as they are picked; the form sends their URLs. */
function ReturnPhotos() {
  const [urls, setUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    for (const f of [...files].slice(0, 4 - urls.length)) {
      const fd = new FormData();
      fd.append("file", await shrinkPhoto(f));
      const r = await fetch("/api/returns/photo", { method: "POST", body: fd }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : { error: "Upload failed. Check your connection." };
      if (j.url) setUrls((u) => [...u, j.url].slice(0, 4));
      else setErr(j.error ?? "Upload failed");
    }
    setBusy(false);
  }
  return (
    <div>
      <span className="label">Photos (needed for damaged pieces, up to 4)</span>
      <div className="flex flex-wrap gap-2">
        {urls.map((u) => (
          <div key={u} className="relative">
            <input type="hidden" name="photos" value={u} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-20 w-16 rounded-lg object-cover ring-1 ring-black/10" />
            <button type="button" onClick={() => setUrls((x) => x.filter((y) => y !== u))} aria-label="Remove photo" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[#2B1018] text-white">
              <X size={11} />
            </button>
          </div>
        ))}
        {urls.length < 4 && (
          <label className={"grid h-20 w-16 cursor-pointer place-items-center rounded-lg border border-dashed border-[#C9B79F] text-[#7A6660] hover:bg-[#FAF6EF] " + (busy ? "animate-pulse" : "")}>
            <Camera size={18} aria-hidden />
            <span className="sr-only">Add photo</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={busy} onChange={(e) => pick(e.target.files)} data-testid="return-photo" />
          </label>
        )}
      </div>
      {err && <p className="mt-1 text-xs text-[#B91C1C]">{err}</p>}
    </div>
  );
}

export function BuyAgain({ items }: { items: { slug: string; name: string; price: number; color: string; variant: string | null }[] }) {
  const { addMany } = useCart();
  if (!items.length) return null;
  return (
    <button
      onClick={() => addMany(items.map((i) => ({ slug: i.slug, name: i.name, price: i.price, color: i.color, variant: i.variant, line: i.variant ?? undefined })), "Added to your cart again")}
      className="rounded-full bg-[#2A0B14] px-4 py-2 text-sm font-semibold text-white hover:bg-black"
    >
      <RotateCcw size={14} className="inline-block -mt-0.5" aria-hidden /> Buy again
    </button>
  );
}
