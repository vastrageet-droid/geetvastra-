"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { setProductStock } from "@/app/actions/admin";
import type { FormState } from "@/app/actions/auth";

/* ---------- navigation ---------- */
export type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number };

export function AdminNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {items.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={"flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors " + (active ? "bg-white font-semibold text-[#2B1018] shadow-sm" : "text-[#58423F] hover:bg-white/60")}
          >
            <span className="w-5 text-center" aria-hidden>
              {i.icon}
            </span>
            <span className="flex-1">{i.label}</span>
            {!!i.badge && <span className="rounded-full bg-[#5A1A2B] px-1.5 text-[10px] font-bold text-white">{i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/* ---------- forms ---------- */
export function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{s.error}</p>;
  if (s.ok) return <p className="rounded-xl bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#065F46]">{s.ok}</p>;
  return null;
}

/** Wraps server-rendered inputs in a form bound to a (prevState, FormData) server action. */
export function ActionForm({
  action,
  submit = "Save",
  children,
  className = "",
  resetOnOk = false,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  submit?: string;
  children: React.ReactNode;
  className?: string;
  resetOnOk?: boolean;
}) {
  const [s, run, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnOk && s?.ok) ref.current?.reset();
  }, [s, resetOnOk]);
  return (
    <form ref={ref} action={run} className={className}>
      {children}
      <div className="mt-4 space-y-3">
        <Msg s={s} />
        <button disabled={pending} className="btn-pink disabled:opacity-50">
          {pending ? "Saving…" : submit} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </button>
      </div>
    </form>
  );
}

/** A button that runs a bound server action, optionally after a confirm prompt. */
export function ActionButton({ action, confirm: ask, children, className = "" }: { action: () => Promise<unknown>; confirm?: string; children: React.ReactNode; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (ask && !window.confirm(ask)) return;
        start(async () => {
          await action();
        });
      }}
      className={"rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-black/10 transition-colors hover:bg-black/5 disabled:opacity-50 " + className}
    >
      {pending ? "…" : children}
    </button>
  );
}

/** Inline stock editor in the products table. */
export function StockInput({ id, stock }: { id: number; stock: number }) {
  const [v, setV] = useState(String(stock));
  const [pending, start] = useTransition();
  const dirty = v !== String(stock);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(v);
        if (Number.isInteger(n) && n >= 0) start(() => setProductStock(id, n));
      }}
      className="flex items-center gap-1"
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        aria-label="Stock"
        className={"w-14 rounded-lg px-2 py-1 text-right text-sm ring-1 " + (stock === 0 ? "ring-[#FCA5A5]" : stock <= 3 ? "ring-[#FCD34D]" : "ring-black/10")}
      />
      {dirty && <button className="rounded-lg bg-[#2B1018] px-2 py-1 text-[11px] font-semibold text-white">{pending ? "…" : "Set"}</button>}
    </form>
  );
}

/** Photo manager: uploads to /api/admin/upload and keeps the ordered list in a hidden "images" input. */
export function ImageUploader({ initial }: { initial: string[] }) {
  const [imgs, setImgs] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    for (const f of Array.from(files).slice(0, 8 - imgs.length)) {
      const fd = new FormData();
      fd.append("file", f);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) setImgs((x) => [...x, j.url]);
      else setErr(j.error ?? "Upload failed");
    }
    setBusy(false);
  }
  const move = (i: number, d: number) =>
    setImgs((x) => {
      const y = [...x];
      const j = i + d;
      if (j < 0 || j >= y.length) return x;
      [y[i], y[j]] = [y[j], y[i]];
      return y;
    });
  return (
    <div>
      <input type="hidden" name="images" value={JSON.stringify(imgs)} />
      <div className="grid grid-cols-4 gap-3">
        {imgs.map((src, i) => (
          <div key={src} className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-[#F2EBE0]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold">Cover</span>}
            <div className="absolute inset-x-1 bottom-1 flex justify-between opacity-0 transition-opacity group-hover:opacity-100">
              <button type="button" onClick={() => move(i, -1)} className="rounded-full bg-white px-2 text-xs" aria-label="Move left">
                <ArrowLeft size={12} aria-hidden />
              </button>
              <button type="button" onClick={() => setImgs((x) => x.filter((_, k) => k !== i))} className="rounded-full bg-white px-2 text-xs text-[#B91C1C]" aria-label="Remove">
                <X size={12} aria-hidden />
              </button>
              <button type="button" onClick={() => move(i, 1)} className="rounded-full bg-white px-2 text-xs" aria-label="Move right">
                <ArrowRight size={12} aria-hidden />
              </button>
            </div>
          </div>
        ))}
        {imgs.length < 8 && (
          <label className="grid aspect-[3/4] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-black/15 text-center text-xs text-[#6E5C57] hover:border-[#5A1A2B]">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
            {busy ? "Uploading…" : "+ Add photos"}
          </label>
        )}
      </div>
      {err && <p className="mt-2 text-xs text-[#B91C1C]">{err}</p>}
      <p className="mt-2 text-xs text-[#A2918B]">Up to 8 photos, 3:4 portrait works best. With no photos the store shows the woven-art illustration.</p>
    </div>
  );
}

/** URL-driven search box + select filters for admin tables. */
export function TableFilters({ q = "", selects = [] }: { q?: string; selects?: { name: string; value: string; options: [string, string][] }[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete("page");
    router.replace(`${path}?${n.toString()}`);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q") ?? ""));
        }}
      >
        <input name="q" defaultValue={q} placeholder="Search…" className="input !w-56 !py-2" />
      </form>
      {selects.map((s) => (
        <select key={s.name} value={s.value} onChange={(e) => set(s.name, e.target.value)} className="input !w-auto !py-2">
          {s.options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
}
