import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

export function Pager({ page, total, per, sp }: { page: number; total: number; per: number; sp: Record<string, string | undefined> }) {
  const pages = Math.ceil(total / per);
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => !!e[1]));
    q.set("page", String(p));
    return `?${q.toString()}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-[#6E5C57]">
        Page {page} of {pages} · {total} total
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className="rounded-full px-4 py-1.5 ring-1 ring-black/10 hover:bg-white">
            <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Prev
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className="rounded-full px-4 py-1.5 ring-1 ring-black/10 hover:bg-white">
            Next <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

export function PageTitle({ children, count, actions }: { children: React.ReactNode; count?: number; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold tracking-tight">
        {children} {count != null && <span className="text-lg font-medium text-[#A2918B]">{count}</span>}
      </h1>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export const dt = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const dtt = (d: Date) => d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Builds a CSV response; every cell is quoted and formula-leading characters are neutralised. */
export function csv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let t = v == null ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const body = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response("﻿" + body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"` } });
}
