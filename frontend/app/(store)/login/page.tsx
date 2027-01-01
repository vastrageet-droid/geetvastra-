import Image from "next/image";
import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { demoLogin } from "@/app/actions/auth";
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
    <div className="-mx-5 -mb-28 -mt-8 grid md:-mx-10 md:-mt-12 md:grid-cols-2">
      <div className="relative h-[38svh] overflow-hidden bg-[#765b54] md:h-auto md:min-h-[88vh]">
        <Image src="/images/people/tile-dupatta.webp" alt="" fill loading="eager" sizes="(max-width: 767px) 100vw, 50vw" className="page-photo object-cover object-[50%_25%]" />
      </div>
    <div className="mx-auto w-full max-w-md self-center px-5 py-12">
      <h1 className="text-center text-[2rem] md:text-[2.75rem]">
        Log in or sign up
      </h1>
      <p className="mt-2 text-center text-sm text-soft">Log in with your mobile number. We send a code, no password or email needed.</p>
      <div className="card mt-8">
        <OtpLogin mode={mode} next={safe} />
      </div>
      {mode !== "firebase" && process.env.NODE_ENV !== "production" && (
        <form action={demoLogin} className="card mt-4 !py-4">
          <input type="hidden" name="next" value={safe ?? ""} />
          <p className="text-xs font-semibold text-wine">Local preview only</p>
          <p className="mt-1 text-sm text-soft">Explore a ready-made account with orders, saved addresses, points, a gift card and a booked appointment.</p>
          <button data-testid="demo-login" className="mt-3 flex w-full items-center justify-center gap-2 border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-black/[0.03]">
            <UserRound size={16} /> Continue as demo customer
          </button>
        </form>
      )}
    </div>
    </div>
  );
}
