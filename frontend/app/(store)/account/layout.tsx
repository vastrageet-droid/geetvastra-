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
      <h1 className="mt-6 text-[2rem] md:text-[2.75rem]">
        Namaste, {u.name ? u.name.split(" ")[0] : "ji"}
      </h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[220px_1fr]">
        <nav className="card h-fit !p-3">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="block px-4 py-2.5 text-sm font-medium hover:bg-mist">
              {label}
            </Link>
          ))}
          {isStaff(u) && (
            <a href="/admin" className="block px-4 py-2.5 text-sm font-semibold text-wine hover:bg-mist">
              Admin panel <ArrowRight size={14} className="inline-block -mt-0.5" aria-hidden />
            </a>
          )}
          <form action={logout}>
            <button className="w-full px-4 py-2.5 text-left text-sm font-medium text-soft hover:bg-mist">Log out</button>
          </form>
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
