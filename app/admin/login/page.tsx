import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/art";
import { LoginForm } from "@/components/store/forms";
import { getUser, isStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff login — GeetVastra", robots: { index: false, follow: false } };

export default async function Page() {
  const u = await getUser();
  if (isStaff(u)) redirect("/admin");
  return (
    <div className="grid min-h-screen place-items-center bg-[#F3F1EE] px-4">
      <div className="w-full max-w-sm">
        <div className="flex justify-center">
          <Logo light={false} />
        </div>
        <div className="card mt-6" data-testid="admin-login">
          <p className="flex items-center gap-2 text-lg font-bold">
            <ShieldCheck size={19} className="text-[#5A1A2B]" /> Staff login
          </p>
          <p className="mt-1 text-sm text-[#6E5C57]">For the GeetVastra team. Customers sign in with their mobile number on the store.</p>
          {u && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">You are signed in as a customer. Sign in with a staff account to open the admin.</p>}
          <div className="mt-5">
            <LoginForm scope="staff" />
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-[#6E5C57]">
          <Link href="/" className="font-semibold hover:text-[#5A1A2B]">
            Back to the store
          </Link>
        </p>
      </div>
    </div>
  );
}
