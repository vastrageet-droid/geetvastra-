import { CalendarDays, Coins, Heart, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "@/components/store/forms";
import { isStaff } from "@/lib/auth";
import { accountHome } from "@/lib/loaders";
import { prettyPhone } from "@/lib/otp";

export const metadata: Metadata = { title: "My account — GeetVastra", robots: { index: false } };

export default async function Page() {
  const { user: u, points, orders, wish, appt } = await accountHome();
  const tiles = [
    { href: "/account/rewards", icon: <Coins size={18} />, k: "Points", v: points.toLocaleString("en-IN"), sub: `Worth ₹${points.toLocaleString("en-IN")}` },
    { href: "/account/orders", icon: <Package size={18} />, k: "Orders", v: String(orders), sub: "Track & reorder" },
    { href: "/wishlist", icon: <Heart size={18} />, k: "Wishlist", v: String(wish), sub: "Saved pieces" },
    { href: "/account/appointments", icon: <CalendarDays size={18} />, k: "Next appointment", v: appt ? appt.date.slice(5).split("-").reverse().join("/") : "None", sub: appt ? `${appt.slot} · ${appt.status}` : "Book a styling call" },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="account-tiles">
        {tiles.map((t) => (
          <Link key={t.k} href={t.href} className="card !p-4 transition hover:-translate-y-0.5">
            <span className="text-[#5A1A2B]">{t.icon}</span>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#A2918B]">{t.k}</p>
            <p className="text-2xl font-extrabold">{t.v}</p>
            <p className="text-xs capitalize text-[#6E5C57]">{t.sub}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm name={u.name} email={u.email} phone={u.phone ? prettyPhone(u.phone) : null} />
        <div className="space-y-6">
          {u.hasPassword && <PasswordForm />}
          {!isStaff(u) && <DeleteAccountForm />}
        </div>
      </div>
    </div>
  );
}
