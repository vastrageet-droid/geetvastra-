"use client";

import { ArrowRight } from "lucide-react";
import { useActionState, useState } from "react";
import { login } from "@/app/actions/auth";

/** Staff sign-in (email + password). */
export function LoginForm({ next, scope = "staff" }: { next?: string; scope?: "staff" | "customer" }) {
  const [s, action, pending] = useActionState(login, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="scope" value={scope} />
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" required autoComplete="email" className="input" />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <div className="relative">
          <input name="password" type={show ? "text" : "password"} required autoComplete="current-password" className="input pr-16" />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#6E5C57]">
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </label>
      {s?.error && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{s.error}</p>}
      {s?.ok && <p className="rounded-xl bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#065F46]">{s.ok}</p>}
      <button disabled={pending} className="btn-pink w-full justify-center disabled:opacity-50">
        {pending ? "Please wait…" : "Log in"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
      </button>
    </form>
  );
}
