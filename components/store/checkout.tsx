"use client";

import { ArrowRight, BadgeCheck, Coins, Gift, Heart, Lock, Package, PartyPopper, Scissors, Sparkles, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { confirmPayment, listOffers, placeOrder, quoteCart } from "@/app/actions/store";
import { payWithRazorpay } from "@/lib/client/razorpay";
import { OtpLogin } from "@/components/store/otp-login";
import type { OtpMode } from "@/lib/otp";
import { useCart } from "@/components/cart";
import { inr } from "@/lib/data";
import { track } from "@/lib/track";

type Quote = Awaited<ReturnType<typeof quoteCart>>;
type Addr = { id: number; name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; isDefault: boolean };

function useQuote(coupon: string | null, payment: "cod" | "online", usePoints = false, giftCode: string | null = null, method: "standard" | "express" = "standard") {
  const { items } = useCart();
  const lines = useMemo(() => items.map((i) => ({ slug: i.slug, qty: i.qty, variant: i.variant ?? null, bundle: i.bundle ?? null })), [items]);
  const [q, setQ] = useState<Quote | null>(null);
  const key = JSON.stringify([lines, coupon, payment, usePoints, giftCode, method]);
  useEffect(() => {
    let live = true;
    quoteCart(lines, coupon, payment, usePoints, giftCode, method).then((r) => live && setQ(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { q, lines };
}

type Offer = Awaited<ReturnType<typeof listOffers>>[number];

type Rewards = { usePoints: boolean; setUsePoints: (v: boolean) => void; giftCode: string | null; setGiftCode: (v: string | null) => void };

function RewardsBox({ q, r }: { q: Quote | null; r: Rewards }) {
  const [gc, setGc] = useState(r.giftCode ?? "");
  if (!q) return null;
  return (
    <div className="space-y-2 border-t border-black/10 pt-3" data-testid="rewards">
      {q.loyaltyOn && q.pointsBalance > 0 && (
        <label className={"flex items-center gap-3 rounded-xl px-3 py-2 " + (q.pointsMax > 0 ? "cursor-pointer bg-[#FBF4E6]" : "bg-black/[0.03] opacity-70")}>
          <input type="checkbox" data-testid="use-points" disabled={q.pointsMax === 0} checked={r.usePoints && q.pointsMax > 0} onChange={(e) => r.setUsePoints(e.target.checked)} className="h-4 w-4 accent-[#5A1A2B]" />
          <span className="text-xs">
            <span className="inline-flex items-center gap-1 font-bold"><Coins size={13} className="text-[#7F5F26]" aria-hidden /> Use my points</span>
            <span className="block text-[#6E5C57]">
              {q.pointsMax > 0 ? <>You have {q.pointsBalance.toLocaleString("en-IN")} points. Save up to {inr(q.pointsMax)} on this order.</> : <>You have {q.pointsBalance.toLocaleString("en-IN")} points. Points can pay part of a bigger order.</>}
            </span>
          </span>
        </label>
      )}
      {r.giftCode && q.giftCard ? (
        <p className="flex items-center justify-between rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
          <span className="inline-flex items-center gap-1"><Ticket size={13} aria-hidden /> Gift card <b>{q.giftCard}</b> applied</span>
          <button type="button" onClick={() => (setGc(""), r.setGiftCode(null))} className="underline">Remove</button>
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            r.setGiftCode(gc.trim() || null);
          }}
          className="flex gap-2"
        >
          <input value={gc} onChange={(e) => setGc(e.target.value.toUpperCase())} placeholder="Gift card code" data-testid="gift-code" className="input !py-2" aria-label="Gift card code" />
          <button className="rounded-full bg-black/5 px-4 font-semibold hover:bg-black/10">Apply</button>
        </form>
      )}
      {q.giftCardError && <p className="text-xs text-[#B91C1C]">{q.giftCardError}</p>}
    </div>
  );
}

function Summary({ q, coupon, setCoupon, rewards }: { q: Quote | null; coupon: string | null; setCoupon: (c: string | null) => void; rewards?: Rewards }) {
  const [code, setCode] = useState(coupon ?? "");
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => {
    listOffers().then(setOffers).catch(() => {});
  }, []);
  return (
    <div className="card space-y-3 text-sm">
      <p className="text-lg font-bold">Order summary</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCoupon(code.trim() || null);
        }}
        className="flex gap-2"
      >
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" className="input !py-2" aria-label="Coupon code" />
        <button className="rounded-full bg-black/5 px-4 font-semibold hover:bg-black/10">Apply</button>
      </form>
      {q?.couponError && <p className="text-xs text-[#B91C1C]">{q.couponError}</p>}
      {q?.notice && <p className="rounded-xl bg-[#FBF4E6] px-3 py-2 text-xs text-[#92400E]">{q.notice}</p>}
      {q?.coupon && (
        <p className="flex items-center justify-between rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
          <span>
            <b>{q.coupon}</b> applied
          </span>
          <button
            onClick={() => {
              setCode("");
              setCoupon(null);
            }}
            className="underline"
          >
            Remove
          </button>
        </p>
      )}
      {offers.length > 0 && !q?.coupon && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#A2918B]">Available offers</p>
          {offers.map((o) => {
            const short = q ? Math.max(0, o.minOrder - q.subtotal) : 0;
            return (
              <button
                key={o.code}
                type="button"
                disabled={short > 0}
                onClick={() => (setCode(o.code), setCoupon(o.code))}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[#5A1A2B]/40 px-3 py-2 text-left text-xs hover:bg-[#F5ECE8] disabled:opacity-50"
              >
                <span>
                  <b className="font-mono text-[#5A1A2B]">{o.code}</b> · {o.label}
                  {short > 0 && <span className="block text-[#A2918B]">Add {inr(short)} more to unlock</span>}
                </span>
                <span className="font-semibold text-[#5A1A2B]">{short > 0 ? "" : "Apply"}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="space-y-1.5 border-t border-black/10 pt-3">
        <Row k="Subtotal" v={q ? inr(q.subtotal) : "…"} />
        {!!q?.discount && <Row k="Discount" v={"−" + inr(q.discount)} green />}
        {!!q?.tierDiscount && <Row k="Order offer" v={"−" + inr(q.tierDiscount)} green />}
        <Row k={q?.shippingMethod === "express" ? "Shipping (express)" : q?.freeShipping ? "Shipping (coupon)" : "Shipping"} v={q ? (q.shipping ? inr(q.shipping) : "Free") : "…"} />
        {!!q?.tax && <Row k="Tax" v={inr(q.tax)} />}
        {!!q?.pointsUsed && <Row k="Points" v={"−" + inr(q.pointsUsed)} green />}
        {!!q?.giftCardAmount && <Row k="Gift card" v={"−" + inr(q.giftCardAmount)} green />}
      </div>
      {rewards && <RewardsBox q={q} r={rewards} />}
      <div className="flex justify-between border-t border-black/10 pt-3 text-lg font-bold">
        <span>Total</span>
        <span>{q ? inr(q.total) : "…"}</span>
      </div>
      {q && q.subtotal > 0 && (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
            <div className="h-full rounded-full bg-gradient-to-r from-[#5A1A2B] to-[#D4B06A] transition-all" style={{ width: Math.min(100, ((q.subtotal - q.discount - q.tierDiscount) / q.freeAbove) * 100) + "%" }} />
          </div>
          <p className="mt-1.5 text-xs text-[#6E5C57]">{q.subtotal - q.discount - q.tierDiscount < q.freeAbove ? <>Add {inr(q.freeAbove - (q.subtotal - q.discount - q.tierDiscount))} more for free shipping.</> : <span className="inline-flex items-center gap-1"><PartyPopper size={13} aria-hidden /> You get free shipping!</span>}</p>
        </div>
      )}
      {q?.nextTier && (
        <p className="flex items-start gap-1.5 rounded-xl bg-[#F5ECE8] px-3 py-2 text-xs text-[#4A1422]" data-testid="tier-hint">
          <Sparkles size={13} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            Add <b>{inr(q.nextTier.gap)}</b> more and get <b>{inr(q.nextTier.off)} off</b> your order{q.tierDiscount ? "" : " automatically"}.
          </span>
        </p>
      )}
      {q?.problems.map((p) => (
        <p key={p} className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
          {p}
          {p.startsWith("Choose a size") && (
            <Link href="/cart" className="ml-1 font-semibold underline">
              Pick it in your cart <ArrowRight size={12} className="inline-block -mt-0.5" aria-hidden />
            </Link>
          )}
        </p>
      ))}
    </div>
  );
}
const Row = ({ k, v, green }: { k: string; v: string; green?: boolean }) => (
  <div className={"flex justify-between " + (green ? "text-[#15803D]" : "text-[#58423F]")}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);

/* ------------------------------------------------------------------ */
export function CartPage() {
  const { items, ready, setQty, remove, setVariant } = useCart();
  const [coupon, setCoupon] = useState<string | null>(null);
  const { q } = useQuote(coupon, "online");
  if (!ready) return <div className="card mx-auto mt-10 h-40 max-w-lg animate-pulse" />;
  if (!items.length)
    return (
      <div className="card mx-auto mt-10 max-w-lg text-center">
        <p className="text-2xl font-bold">Your cart is empty</p>
        <p className="mt-2 text-sm text-[#6E5C57]">Your cart is empty. Pick a suit to begin.</p>
        <Link href="/shop" className="btn-pink mt-5">
          Start shopping <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </Link>
      </div>
    );
  return (
    <div className="mx-auto mt-8 grid max-w-6xl gap-8 md:grid-cols-[1fr_360px]">
      <ul className="space-y-3">
        {items.map((it) => {
          const server = q?.items.find((x) => x.slug === it.slug && (x.variant ?? null) === (it.variant ?? null));
          return (
            <li key={it.key} className="flex gap-4 rounded-3xl bg-white p-4">
              <Link href={`/product/${it.slug}`} className="h-28 w-22 shrink-0 overflow-hidden rounded-2xl" style={{ background: it.color, width: 88 }}>
                <div className="mt-20 h-8" style={{ background: it.border ?? "#D4B06A" }} />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div>
                    <Link href={`/product/${it.slug}`} className="font-semibold hover:text-[#5A1A2B]">
                      {it.name}
                    </Link>
                    {it.line && <p className="text-xs text-[#6E5C57]">{it.line}</p>}
                    {it.bundle && <p className="mt-1 inline-block rounded-full bg-[#F5ECE8] px-2 py-0.5 text-[10px] font-bold text-[#5A1A2B]">Any three · 10% off</p>}
                    {server?.needsSize && server.sizes.length > 0 && (
                      <label className="mt-2 flex items-center gap-2 rounded-xl bg-[#FEF2F2] px-2 py-1.5 text-xs font-semibold text-[#B91C1C]">
                        Choose size
                        <select
                          defaultValue=""
                          onChange={(e) => e.target.value && setVariant(it.key, "Size " + e.target.value)}
                          className="rounded-lg bg-white px-2 py-1 text-[#2B1018] outline-none ring-1 ring-black/10"
                          data-testid="cart-size"
                          aria-label={`Size for ${it.name}`}
                        >
                          <option value="" disabled>
                            —
                          </option>
                          {server.sizes.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    {server && !server.needsSize && server.dispatchDays > 2 && <p className="mt-1 text-[11px] text-[#A2918B]"><Scissors size={11} className="inline-block -mt-0.5" aria-hidden /> Made to order · ships in {server.dispatchDays} days</p>}
                  </div>
                  <p className="font-bold">{inr((server?.unit ?? it.price) * it.qty)}</p>
                </div>
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex items-center gap-2 rounded-full bg-black/5 px-2 py-1 text-sm">
                    <button onClick={() => setQty(it.key, it.qty - 1)} className="w-6" aria-label="Decrease">−</button>
                    <span className="w-4 text-center">{it.qty}</span>
                    <button onClick={() => setQty(it.key, Math.min(10, it.qty + 1))} className="w-6" aria-label="Increase">+</button>
                  </div>
                  {server && server.stock < it.qty && <span className="text-xs text-[#B91C1C]">{server.stock === 0 ? "Out of stock" : `Only ${server.stock} left`}</span>}
                  <button onClick={() => remove(it.key)} className="text-xs font-semibold text-[#A2918B] hover:text-[#5A1A2B]">
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-3 md:sticky md:top-28 md:self-start">
        <Summary q={q} coupon={coupon} setCoupon={setCoupon} />
        <Link href={`/checkout${coupon ? `?coupon=${coupon}` : ""}`} className={"btn-pink w-full justify-center " + (q?.problems.length ? "pointer-events-none opacity-40" : "")}>
          Proceed to checkout <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </Link>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
const EMPTY = { name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

export function CheckoutForm({ user, addresses, initialCoupon, otp }: { user: { email: string | null; name: string; phone: string | null } | null; addresses: Addr[]; initialCoupon: string | null; otp: OtpMode }) {
  const { items, ready, clear } = useCart();
  const router = useRouter();
  const [coupon, setCoupon] = useState<string | null>(initialCoupon);
  const [payment, setPayment] = useState<"cod" | "online">("online");
  const [usePoints, setUsePoints] = useState(false);
  const [giftCode, setGiftCode] = useState<string | null>(null);
  const [method, setMethod] = useState<"standard" | "express">("standard");
  const { q, lines } = useQuote(coupon, payment, usePoints, giftCode, method);
  const rewards: Rewards = { usePoints, setUsePoints, giftCode, setGiftCode };
  const def = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [sel, setSel] = useState<number | "new">(def ? def.id : "new");
  const [addr, setAddr] = useState({ ...EMPTY, name: user?.name ?? "", phone: (user?.phone ?? "").replace(/\D/g, "").slice(-10) });
  const [gift, setGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [save, setSave] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [paying, setPaying] = useState(false);

  useEffect(() => track("checkout_start"), []);

  if (!ready) return <div className="card mx-auto mt-10 h-40 max-w-lg animate-pulse" />;
  if (!items.length && !pending)
    return (
      <div className="card mx-auto mt-10 max-w-lg text-center">
        <p className="text-2xl font-bold">Nothing to check out</p>
        <Link href="/shop" className="btn-pink mt-5">
          Browse suits <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </Link>
      </div>
    );

  const submit = () => {
    setErr(null);
    const a = sel === "new" ? addr : (({ name, phone, line1, line2, city, state, pincode }) => ({ name, phone, line1, line2: line2 ?? "", city, state, pincode }))(addresses.find((x) => x.id === sel)!);
    start(async () => {
      if (payment === "online" && !q?.razorpay && q?.total) {
        setPaying(true);
        await new Promise((r) => setTimeout(r, 1400)); // test-mode gateway (no Razorpay keys yet)
        setPaying(false);
      }
      const r = await placeOrder({ email, address: a, lines, coupon, payment, usePoints, giftCode, shippingMethod: method, saveAddress: sel === "new" && save && !!user, gift: { wrap: gift, message: gift ? giftMessage : "" } });
      if (!r.number) return setErr(r.error ?? "Could not place the order");
      clear(); // the order exists now, even if the payment below is not finished
      if (r.pay) {
        try {
          setPaying(true);
          const res = await payWithRazorpay({ ...r.pay, description: `Order ${r.number}` });
          if (res) {
            const c = await confirmPayment({ number: r.number, ...res });
            if (c.error) return router.push(`/order/${r.number}?pay=failed`);
            return router.push(`/order/${r.number}`);
          }
          return router.push(`/order/${r.number}?pay=pending`);
        } catch {
          return router.push(`/order/${r.number}?pay=pending`);
        } finally {
          setPaying(false);
        }
      }
      if (r.error) return router.push(`/order/${r.number}?pay=pending`);
      router.push(`/order/${r.number}`);
    });
  };

  const field = (k: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={k === "line1" || k === "line2" ? "sm:col-span-2" : ""}>
      <span className="label">{label}</span>
      <input value={addr[k]} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} className="input" {...props} />
    </label>
  );

  if (!user)
    return (
      <div className="mx-auto mt-8 grid max-w-6xl gap-8 md:grid-cols-[1fr_380px]">
        <section className="card h-fit" data-testid="checkout-login">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5A1A2B]">Step 1 of 3</p>
          <div className="mt-3 max-w-md">
            <OtpLogin mode={otp} heading="Verify your mobile to check out" onDone={() => router.refresh()} />
          </div>
          <ul className="mt-6 grid gap-2 border-t border-black/5 pt-5 text-xs text-[#6E5C57] sm:grid-cols-3">
            <li className="flex items-center gap-2"><Lock size={14} aria-hidden /> No password to remember</li>
            <li className="flex items-center gap-2"><Package size={14} aria-hidden /> Track every order</li>
            <li className="flex items-center gap-2"><Heart size={14} aria-hidden /> Your cart &amp; wishlist are kept</li>
          </ul>
        </section>
        <div className="md:sticky md:top-28 md:self-start">
          <Summary q={q} coupon={coupon} setCoupon={setCoupon} />
        </div>
      </div>
    );

  return (
    <div className="mx-auto mt-8 grid max-w-6xl gap-8 md:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="card">
          <p className="text-lg font-bold">1. Contact</p>
          <p className="mt-1 text-sm text-[#6E5C57]">
            Ordering as <b className="text-[#2B1018]">{user.name || "you"}</b>
            {user.phone && <> · {user.phone} <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]"><BadgeCheck size={11} className="inline-block -mt-0.5" aria-hidden /> Verified</span></>}
          </p>
          <label className="mt-3 block">
            <span className="label">Email for invoice &amp; updates (optional)</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
          </label>
        </section>

        <section className="card">
          <p className="text-lg font-bold">2. Delivery address</p>
          {addresses.length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {addresses.map((a) => (
                <button key={a.id} onClick={() => setSel(a.id)} className={"rounded-2xl p-4 text-left text-sm ring-2 " + (sel === a.id ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-[#FAF6EF] ring-transparent")}>
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-[#6E5C57]">
                    {a.line1}
                    {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.pincode}
                  </p>
                  <p className="text-[#6E5C57]">{a.phone}</p>
                </button>
              ))}
              <button onClick={() => setSel("new")} className={"rounded-2xl p-4 text-left text-sm font-semibold ring-2 " + (sel === "new" ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-[#FAF6EF] ring-transparent")}>
                + New address
              </button>
            </div>
          )}
          {sel === "new" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {field("name", "Full name", { autoComplete: "name" })}
              {field("phone", "Mobile number", { inputMode: "numeric", maxLength: 10, autoComplete: "tel-national" })}
              {field("line1", "House / street", { autoComplete: "address-line1" })}
              {field("line2", "Landmark (optional)", { autoComplete: "address-line2" })}
              {field("city", "City", { autoComplete: "address-level2" })}
              {field("state", "State", { autoComplete: "address-level1" })}
              {field("pincode", "Pincode", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
              {(
                <label className="flex items-center gap-2 self-end pb-3 text-sm">
                  <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="accent-[#5A1A2B]" /> Save to my addresses
                </label>
              )}
            </div>
          )}
        </section>

        <section className="card">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} className="h-4 w-4 accent-[#5A1A2B]" />
            <span>
              <span className="inline-flex items-center gap-1.5 font-bold"><Gift size={15} className="text-[#5A1A2B]" aria-hidden /> This is a gift</span>
              <span className="block text-xs text-[#6E5C57]">Free gift wrap in a fabric pouch. Prices are left off the packing slip.</span>
            </span>
          </label>
          {gift && <textarea value={giftMessage} onChange={(e) => setGiftMessage(e.target.value.slice(0, 200))} rows={2} placeholder="Your message on the card (optional)" className="input mt-3" aria-label="Gift message" />}
        </section>

        {q?.express && (
          <section className="card" data-testid="delivery-speed">
            <p className="text-lg font-bold">Delivery speed</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { k: "standard" as const, t: "Standard", d: `${q.standardDays}–${q.standardDays + 2} days after dispatch`, fee: "Included" },
                { k: "express" as const, t: "Express", d: `${q.express.days}–${q.express.days + 1} days after dispatch`, fee: "+" + inr(q.express.fee) },
              ].map((m) => (
                <button key={m.k} type="button" onClick={() => setMethod(m.k)} aria-pressed={method === m.k} className={"rounded-2xl p-4 text-left ring-2 " + (method === m.k ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-[#FAF6EF] ring-transparent")}>
                  <p className="flex justify-between font-semibold">
                    {m.t} <span className="text-sm text-[#6E5C57]">{m.fee}</span>
                  </p>
                  <p className="text-xs text-[#6E5C57]">{m.d}</p>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-[#A2918B]">Made-to-order pieces are stitched first; the delivery time starts once they ship.</p>
          </section>
        )}

        <section className="card">
          <p className="text-lg font-bold">3. Payment</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { k: "online" as const, t: "UPI / Card / Netbanking", d: q?.razorpay ? "Secure payment by Razorpay" : "Test mode — no real charge" },
              ...(q?.codEnabled === false ? [] : [{ k: "cod" as const, t: "Cash on delivery", d: "Pay when your order arrives" }]),
            ].map((m) => (
              <button key={m.k} onClick={() => setPayment(m.k)} className={"rounded-2xl p-4 text-left ring-2 " + (payment === m.k ? "bg-[#F5ECE8] ring-[#5A1A2B]" : "bg-[#FAF6EF] ring-transparent")}>
                <p className="font-semibold">{m.t}</p>
                <p className="text-xs text-[#6E5C57]">{m.d}</p>
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-3 md:sticky md:top-28 md:self-start">
        <Summary q={q} coupon={coupon} setCoupon={setCoupon} rewards={rewards} />
        <ul className="card max-h-56 space-y-2 overflow-y-auto !p-4 text-sm">
          {items.map((i) => (
            <li key={i.key} className="flex justify-between gap-2">
              <span className="truncate">
                {i.qty} × {i.name}
              </span>
              <span className="shrink-0 text-[#6E5C57]">{inr((q?.items.find((x) => x.slug === i.slug)?.unit ?? i.price) * i.qty)}</span>
            </li>
          ))}
        </ul>
        {err && <p className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">{err}</p>}
        <button onClick={submit} disabled={pending || !q || q.problems.length > 0} className="btn-pink w-full justify-center !py-3 disabled:opacity-40">
          {paying ? "Processing payment…" : pending ? "Placing order…" : payment === "cod" || q?.total === 0 ? `Place order · ${q ? inr(q.total) : ""}` : `Pay ${q ? inr(q.total) : ""}`} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </button>
        <p className="text-center text-[11px] text-[#A2918B]">By placing the order you agree to our terms and returns policy.</p>
      </div>
    </div>
  );
}
