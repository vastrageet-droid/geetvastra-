"use client";

import { Sparkle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

function left(ms: number) {
  if (ms <= 0) return "";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${d ? d + "d " : ""}${hh}:${mm}:${ss}`;
}

/** Countdown text, rendered only after mount to avoid a server/client mismatch. */
export function Countdown({ to, prefix = "Ends in " }: { to: string; prefix?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now == null) return null;
  const txt = left(new Date(to).getTime() - now);
  return txt ? (
    <span className="tabular-nums" data-testid="countdown">
      {prefix}
      {txt}
    </span>
  ) : null;
}

export type { Announcement } from "@/lib/home-types";
import type { Announcement } from "@/lib/home-types";

export function AnnouncementBar({ a, fixed = false }: { a: Announcement; fixed?: boolean }) {
  if (!a) return null;
  const body = (
    <>
      <span className="font-semibold">{a.text}</span>
      {a.endsAt && (
        <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">
          <Countdown to={a.endsAt} />
        </span>
      )}
    </>
  );
  // endless strip like the bottom ticker: two identical halves slide by -50%
  const strip = (
    <div className="marquee-ann flex w-max whitespace-nowrap group-hover:[animation-play-state:paused]">
      {[0, 1].map((half) => (
        <div key={half} className="flex" aria-hidden={half === 1}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="flex shrink-0 items-center px-6">
              {body}
              <Sparkle size={10} className="ml-12 fill-[#D4B06A] text-[#D4B06A]" aria-hidden />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
  return (
    <div className={"z-[80] flex h-9 items-center overflow-hidden text-xs text-white " + (fixed ? "fixed inset-x-0 top-0" : "relative")} style={{ background: a.bg }} data-testid="announcement">
      {a.href ? (
        <Link href={a.href} className="group block w-full" aria-label={a.text}>
          {strip}
        </Link>
      ) : (
        <div className="group w-full">{strip}</div>
      )}
    </div>
  );
}
