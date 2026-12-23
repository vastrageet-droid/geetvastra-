import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { demoLogin } from "@/app/actions/auth";
import { LoginForm } from "@/components/store/forms";
import { OtpLogin } from "@/components/store/otp-login";
import { getUser, isStaff } from "@/lib/auth";
import { otpMode } from "@/lib/otp";

export const metadata: Metadata = { title: "Log in — GeetVastra", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [u, { next }] = await Promise.all([getUser(), searchParams]);
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : undefined;
  // A brand-new phone account lands here once more (the session cookie refreshes the page) to add a name.
  if (u && (u.name || isStaff(u))) redirect(isStaff(u) ? "/admin" : (safe ?? "/account"));
  if (u)
    return (
      <div className="mx-auto mt-10 max-w-md">
        <div className="card">
          <OtpLogin mode={otpMode()} next={safe} startAt="profile" />
        </div>
      </div>
    );
  const mode = otpMode();
  return (
    <div className="mx-auto mt-10 max-w-md">
      <h1 className="text-center text-4xl font-extrabold tracking-tight">
        Welcome <span className="grad">back</span>
      </h1>
      <p className="mt-2 text-center text-sm text-[#6E5C57]">Track orders, keep your wishlist and check out faster. No password needed.</p>
      <div className="card mt-8">
        <OtpLogin mode={mode} next={safe} />
      </div>
      {mode !== "firebase" && process.env.NODE_ENV !== "production" && (
        <form action={demoLogin} className="card mt-4 !py-4">
          <input type="hidden" name="next" value={safe ?? ""} />
          <p className="text-xs font-bold uppercase tracking-wider text-[#5A1A2B]">Local preview only</p>
          <p className="mt-1 text-sm text-[#6E5C57]">Explore a ready-made account with orders, saved addresses, points, a gift card and a booked appointment.</p>
          <button data-testid="demo-login" className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-black/[0.03]">
            <UserRound size={16} /> Continue as demo customer
          </button>
        </form>
      )}
      <details className="card mt-4 !py-4">
        <summary className="cursor-pointer text-sm font-semibold text-[#6E5C57]">Have an older account with a password?</summary>
        <div className="mt-4">
          <LoginForm next={safe} scope="customer" />
        </div>
      </details>
    </div>
  );
}
