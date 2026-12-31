"use client";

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

/** Copies per half of the track. Two equal halves make the loop seamless. */
const COPIES = 6;

/** "One | Two" or "One. Two." become separate messages. "Rs. 500" stays in one piece. */
function messages(text: string) {
  return text
    .split(/\s*\|\s*|\.\s+(?=[A-Z])/)
    .map((t) => t.trim().replace(/\.$/, ""))
    .filter(Boolean);
}

/** Moving strip at the top of the store. It pauses on hover and focus, and stands still under reduced motion. */
export function AnnouncementBar({ a }: { a: Announcement }) {
  if (!a) return null;
  const list = messages(a.text);
  if (!list.length) return null;
  const chars = list.reduce((n, t) => n + t.length + 9, 0) + (a.endsAt ? 26 : 0);

  const track = (
    <span className="ann-track" style={{ animationDuration: `${Math.round(Math.max(chars * COPIES * 0.17, 30))}s` }}>
      {[0, 1].map((half) => (
        <span key={half} className="ann-half" aria-hidden={half === 1 || undefined}>
          {Array.from({ length: COPIES }, (_, c) => (
            <span key={c} className="ann-set" aria-hidden={c > 0 || undefined}>
              {list.map((t, i) => (
                <span key={i} className="ann-item">
                  {t}
                </span>
              ))}
              {a.endsAt && (
                <span className="ann-item font-semibold">
                  <Countdown to={a.endsAt} />
                </span>
              )}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
  return (
    <div data-testid="announcement" className="ann" style={{ background: a.bg }}>
      {a.href ? (
        <Link href={a.href} className="ann-row">
          {track}
        </Link>
      ) : (
        <div className="ann-row">{track}</div>
      )}
    </div>
  );
}
