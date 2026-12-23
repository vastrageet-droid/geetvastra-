"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import type { ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import { completeProfile, loginWithFirebase, sendDevOtp, verifyDevOtp, type OtpResult } from "@/app/actions/auth";
import { firebaseApp } from "@/lib/client/firebase";
import { clearLocalWish, localWish } from "@/lib/client/wish";
import type { OtpMode } from "@/lib/otp";

type Step = "phone" | "code" | "profile";

const firebaseError = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("invalid-verification-code")) return "That code isn't right. Check the SMS and try again.";
  if (code.includes("code-expired")) return "This code has expired. Please request a new one.";
  if (code.includes("too-many-requests")) return "Too many attempts. Please wait a few minutes and try again.";
  if (code.includes("invalid-phone-number")) return "Enter a valid 10-digit Indian mobile number";
  if (code.includes("captcha")) return "Security check failed. Please refresh the page and try again.";
  return "Could not send the code. Please try again.";
};

/**
 * Mobile-number login with a one-time password.
 * Uses Firebase Phone Auth when configured; in local development without Firebase keys it shows the code on screen.
 */
export function OtpLogin({ mode, next, onDone, heading = "Log in with your mobile", startAt = "phone" }: { mode: OtpMode; next?: string; onDone?: () => void; heading?: string; startAt?: Step }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(startAt);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const confirmation = useRef<ConfirmationResult | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const captchaBox = useRef<HTMLDivElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => () => verifier.current?.clear(), []);
  useEffect(() => {
    if (step === "code") setTimeout(() => codeInput.current?.focus(), 50);
  }, [step]);

  const finish = (r: OtpResult) => {
    if (r.error) return setError(r.error);
    clearLocalWish();
    if (r.needsProfile) return setStep("profile");
    done(r.staff);
  };
  const done = (staff?: boolean) => {
    if (onDone) {
      onDone();
      router.refresh();
    } else if (staff && !next) window.location.assign("/admin"); // the admin is a separate app: full page load
    else router.replace(next ?? "/account");
  };

  async function send() {
    setError(null);
    const ten = phone.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(ten)) return setError("Enter a valid 10-digit Indian mobile number");
    setBusy(true);
    try {
      if (mode === "dev") {
        const r = await sendDevOtp(ten);
        if (r.error) return setError(r.error);
        setDevCode(r.code ?? null);
      } else {
        const { getAuth, RecaptchaVerifier, signInWithPhoneNumber } = await import("firebase/auth");
        const auth = getAuth(await firebaseApp());
        auth.languageCode = "en";
        verifier.current?.clear();
        verifier.current = new RecaptchaVerifier(auth, captchaBox.current!, { size: "invisible" });
        confirmation.current = await signInWithPhoneNumber(auth, "+91" + ten, verifier.current);
      }
      setCode("");
      setStep("code");
      setWait(30);
    } catch (e) {
      verifier.current?.clear();
      verifier.current = null;
      setError(firebaseError(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code");
    setBusy(true);
    try {
      if (mode === "dev") finish(await verifyDevOtp(phone, code, localWish()));
      else {
        const cred = await confirmation.current!.confirm(code);
        const token = await cred.user.getIdToken();
        const r = await loginWithFirebase(token, localWish());
        const { getAuth, signOut } = await import("firebase/auth");
        await signOut(getAuth(await firebaseApp())); // our own session cookie takes over from here
        finish(r);
      }
    } catch (e) {
      setError(firebaseError(e));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "off")
    return <p className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">Mobile login isn&apos;t set up yet. Please contact us to complete your order.</p>;

  return (
    <div className="space-y-4">
      <div ref={captchaBox} />
      <AnimatePresence mode="wait" initial={false}>
        {step === "phone" && (
          <motion.form
            key="phone"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="space-y-4"
          >
            <p className="text-lg font-bold">{heading}</p>
            <label className="block">
              <span className="label">Mobile number</span>
              <div className="flex items-center rounded-2xl bg-white ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-[#5A1A2B]">
                <span className="pl-4 pr-2 text-sm font-semibold text-[#6E5C57]">+91</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  className="h-12 min-w-0 flex-1 bg-transparent pr-4 text-base tracking-wide outline-none"
                  aria-label="Mobile number"
                  name="phone"
                />
              </div>
            </label>
            {error && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{error}</p>}
            <button disabled={busy} className="btn-pink w-full justify-center disabled:opacity-50">
              {busy ? "Sending code…" : "Send OTP"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
            </button>
            <p className="text-center text-xs text-[#A2918B]">We&apos;ll text you a 6-digit code. New here? Your account is created automatically.</p>
          </motion.form>
        )}

        {step === "code" && (
          <motion.form
            key="code"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onSubmit={(e) => {
              e.preventDefault();
              verify();
            }}
            className="space-y-4"
          >
            <p className="text-lg font-bold">Enter the code</p>
            <p className="text-sm text-[#6E5C57]">
              Sent to +91 {phone.slice(0, 5)} {phone.slice(5)} ·{" "}
              <button type="button" onClick={() => (setStep("phone"), setError(null))} className="font-semibold text-[#5A1A2B]">
                Change
              </button>
            </p>
            {devCode && (
              <p className="rounded-xl bg-[#FFFBEB] px-4 py-2.5 text-sm text-[#92400E]" data-testid="dev-otp">
                Development mode — no SMS is sent. Your code is <b className="font-mono tracking-widest">{devCode}</b>
              </p>
            )}
            <input
              ref={codeInput}
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••••"
              className="h-14 w-full rounded-2xl bg-white text-center font-mono text-2xl tracking-[0.6em] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-[#5A1A2B]"
              aria-label="One-time code"
              name="otp"
            />
            {error && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{error}</p>}
            <button disabled={busy || code.length !== 6} className="btn-pink w-full justify-center disabled:opacity-50">
              {busy ? "Verifying…" : "Verify & continue"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
            </button>
            <p className="text-center text-xs text-[#6E5C57]">
              Didn&apos;t get it?{" "}
              <button type="button" disabled={wait > 0 || busy} onClick={send} className="font-semibold text-[#5A1A2B] disabled:text-[#A2918B]">
                {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
              </button>
            </p>
          </motion.form>
        )}

        {step === "profile" && (
          <motion.div key="profile" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <ProfileStep onDone={() => done()} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileStep({ onDone }: { onDone: () => void }) {
  const [s, action, pending] = useActionState(async (p: Parameters<typeof completeProfile>[0], fd: FormData) => {
    const r = await completeProfile(p, fd);
    if (r?.ok) onDone();
    return r;
  }, undefined);
  return (
    <form action={action} className="space-y-4">
      <p className="text-lg font-bold">You&apos;re in! What should we call you?</p>
      <label className="block">
        <span className="label">Full name</span>
        <input name="name" required autoComplete="name" className="input" />
      </label>
      <label className="block">
        <span className="label">Email (optional, for order updates)</span>
        <input name="email" type="email" autoComplete="email" className="input" />
      </label>
      {s?.error && <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{s.error}</p>}
      <button disabled={pending} className="btn-pink w-full justify-center disabled:opacity-50">
        {pending ? "Saving…" : "Continue"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
      </button>
    </form>
  );
}
