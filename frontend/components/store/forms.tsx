"use client";

import { ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { changePassword, deleteAccount, login, updateProfile, type FormState } from "@/app/actions/auth";
import { deleteAddress, saveAddress, sendMessage } from "@/app/actions/store";

function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <p className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">{s.error}</p>;
  if (s.ok) return <p className="rounded-xl bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#065F46]">{s.ok}</p>;
  return null;
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button disabled={pending} className="btn-pink w-full justify-center disabled:opacity-50">
      {pending ? "Please wait…" : children} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
    </button>
  );
}

export function LoginForm({ next, scope = "customer" }: { next?: string; scope?: "staff" | "customer" }) {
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
      <Msg s={s} />
      <Submit pending={pending}>Log in</Submit>
    </form>
  );
}

export function ProfileForm({ name, email, phone }: { name: string; email: string | null; phone: string | null }) {
  const [s, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="card space-y-4">
      <p className="text-lg font-bold">Profile</p>
      <label className="block">
        <span className="label">Full name</span>
        <input name="name" defaultValue={name} required className="input" />
      </label>
      <label className="block">
        <span className="label">Email (for order updates)</span>
        <input name="email" type="email" defaultValue={email ?? ""} className="input" />
      </label>
      <div>
        <span className="label">Mobile</span>
        <p className="flex items-center gap-2 rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
          {phone ?? "Not added"}
          {phone && <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]"><BadgeCheck size={11} className="inline-block -mt-0.5" aria-hidden /> Verified</span>}
        </p>
      </div>
      <Msg s={s} />
      <Submit pending={pending}>Save profile</Submit>
    </form>
  );
}

export function DeleteAccountForm() {
  const [s, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-semibold text-[#B91C1C]">Delete my account</summary>
      <form action={action} className="mt-4 space-y-3 text-sm">
        <p className="text-[#6E5C57]">This removes your profile, saved addresses, wishlist and reviews. Past orders are kept for tax records but are no longer linked to you. This can&apos;t be undone.</p>
        <label className="block">
          <span className="label">Type DELETE to confirm</span>
          <input name="confirm" autoComplete="off" className="input" />
        </label>
        <Msg s={s} />
        <button disabled={pending} className="rounded-full bg-[#B91C1C] px-5 py-2.5 font-semibold text-white disabled:opacity-50">
          {pending ? "Deleting…" : "Delete account permanently"}
        </button>
      </form>
    </details>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="card space-y-4">
      <p className="text-lg font-bold">Change password</p>
      <label className="block">
        <span className="label">Current password</span>
        <input name="current" type="password" autoComplete="current-password" className="input" />
      </label>
      <label className="block">
        <span className="label">New password</span>
        <input name="next" type="password" minLength={8} autoComplete="new-password" className="input" />
      </label>
      <Msg s={s} />
      <Submit pending={pending}>Update password</Submit>
    </form>
  );
}

type Addr = { id: number; name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; isDefault: boolean };

export function AddressBook({ addresses }: { addresses: Addr[] }) {
  const [edit, setEdit] = useState<Addr | "new" | null>(addresses.length ? null : "new");
  const [s, action, pending] = useActionState(async (p: FormState, fd: FormData) => {
    const r = await saveAddress(p, fd);
    if (r?.ok) setEdit(null);
    return r;
  }, undefined);
  const [delPending, start] = useTransition();
  const a = edit && edit !== "new" ? edit : null;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {addresses.map((x) => (
          <div key={x.id} className="card !p-5 text-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{x.name}</p>
              {x.isDefault && <span className="rounded-full bg-[#F5ECE8] px-2 py-0.5 text-[10px] font-bold text-[#5A1A2B]">Default</span>}
            </div>
            <p className="mt-1 text-[#6E5C57]">
              {x.line1}
              {x.line2 ? `, ${x.line2}` : ""}, {x.city}, {x.state} {x.pincode}
            </p>
            <p className="text-[#6E5C57]">{x.phone}</p>
            <div className="mt-3 flex gap-3 text-xs font-semibold">
              <button onClick={() => setEdit(x)} className="text-[#2B1018] hover:underline">
                Edit
              </button>
              <button disabled={delPending} onClick={() => confirm("Delete this address?") && start(() => deleteAddress(x.id))} className="text-[#B91C1C] hover:underline">
                Delete
              </button>
            </div>
          </div>
        ))}
        {edit === null && (
          <button onClick={() => setEdit("new")} className="card grid min-h-32 place-items-center !p-5 text-sm font-semibold text-[#5A1A2B]">
            + Add a new address
          </button>
        )}
      </div>
      {edit && (
        <form key={a?.id ?? "new"} action={action} className="card grid gap-3 sm:grid-cols-2">
          <p className="text-lg font-bold sm:col-span-2">{a ? "Edit address" : "New address"}</p>
          <input type="hidden" name="id" value={a?.id ?? ""} />
          {(
            [
              ["name", "Full name"],
              ["phone", "Mobile"],
              ["line1", "House / street"],
              ["line2", "Landmark (optional)"],
              ["city", "City"],
              ["state", "State"],
              ["pincode", "Pincode"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className={k.startsWith("line") ? "sm:col-span-2" : ""}>
              <span className="label">{l}</span>
              <input name={k} defaultValue={a ? (a[k] ?? "") : ""} className="input" />
            </label>
          ))}
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" name="isDefault" defaultChecked={a?.isDefault} className="accent-[#5A1A2B]" /> Default address
          </label>
          <div className="sm:col-span-2">
            <Msg s={s} />
          </div>
          <div className="flex gap-3 sm:col-span-2">
            <button disabled={pending} className="btn-pink">
              {pending ? "Saving…" : "Save address"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
            </button>
            {addresses.length > 0 && (
              <button type="button" onClick={() => setEdit(null)} className="rounded-full px-4 text-sm font-semibold text-[#6E5C57]">
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export function ContactForm() {
  const [s, action, pending] = useActionState(sendMessage, undefined);
  if (s?.ok) return <p className="card text-[#065F46]">{s.ok}</p>;
  return (
    <form action={action} className="card space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Name</span>
          <input name="name" required className="input" />
        </label>
        <label>
          <span className="label">Email</span>
          <input name="email" type="email" required className="input" />
        </label>
      </div>
      <label className="block">
        <span className="label">Subject</span>
        <input name="subject" className="input" />
      </label>
      <label className="block">
        <span className="label">Message</span>
        <textarea name="body" rows={5} required className="input" />
      </label>
      <Msg s={s} />
      <Submit pending={pending}>Send message</Submit>
    </form>
  );
}
