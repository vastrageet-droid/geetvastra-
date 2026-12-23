import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { requireUser, isStaff } from "@/lib/auth";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser("/account");
  const links = [
    ["/account", "Profile"],
    ["/account/orders", "My orders"],
    ["/account/returns", "Returns"],
    ["/account/addresses", "Addresses"],
    ["/account/rewards", "Points & gift cards"],
    ["/account/appointments", "Appointments"],
    ["/wishlist", "Wishlist"],
  ];
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight md:text-5xl">
        Namaste, <span className="grad">{u.name ? u.name.split(" ")[0] : "ji"}</span>
      </h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[220px_1fr]">
        <nav className="card h-fit !p-3">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="block rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-[#F5ECE8]">
              {label}
            </Link>
          ))}
          {isStaff(u) && (
            <Link href="/admin" className="block rounded-xl px-4 py-2.5 text-sm font-semibold text-[#5A1A2B] hover:bg-[#F5ECE8]">
              Admin panel <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
            </Link>
          )}
          <form action={logout}>
            <button className="w-full rounded-xl px-4 py-2.5 text-left text-sm font-medium text-[#6E5C57] hover:bg-black/5">Log out</button>
          </form>
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
