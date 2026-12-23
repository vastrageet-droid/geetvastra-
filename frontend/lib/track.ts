"use client";

/** Random v4 UUID. crypto.randomUUID only exists on HTTPS/localhost, getRandomValues works everywhere. */
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Lightweight first-party analytics: page views, product views, add-to-cart, search. */
export function sessionId() {
  if (typeof window === "undefined") return "";
  try {
    let id = localStorage.getItem("gv_sid");
    if (!id) {
      id = uuid();
      localStorage.setItem("gv_sid", id);
    }
    return id;
  } catch {
    return ""; // storage blocked (private mode, in-app browsers): analytics only, never break the page
  }
}

export function track(type: string, data: { path?: string; slug?: string; q?: string } = {}) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ type, path: data.path ?? location.pathname, slug: data.slug, q: data.q, sessionId: sessionId() });
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
  else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
}
