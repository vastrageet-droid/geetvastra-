import { ArrowUpRight, BadgePercent, BellRing, BookOpen, CalendarDays, ChartLine, FolderTree, Gift, History, House, LayoutDashboard, Mail, MapPin, MessageSquareText, Package, Settings, ShieldCheck, Shirt, Star, Tag, Truck, Undo2, Users, Warehouse, Zap } from "lucide-react";
import { and, count, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { AdminNav, type NavItem } from "@/components/admin/ui";
import { Logo } from "@/components/art";
import { can, requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import type { Permission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Admin — GeetVastra", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const db = await getDb();
  const [[pending], [unread], [reviews], [rets], [alerts], [appts], [outbox], [low], [toShip]] = await Promise.all([
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "pending")),
    db.select({ n: count() }).from(s.messages).where(eq(s.messages.read, false)),
    db.select({ n: count() }).from(s.reviews).where(eq(s.reviews.status, "pending")),
    db.select({ n: count() }).from(s.returns).where(eq(s.returns.status, "requested")),
    db.select({ n: count() }).from(s.stockAlerts).where(isNull(s.stockAlerts.notifiedAt)),
    db.select({ n: count() }).from(s.appointments).where(eq(s.appointments.status, "requested")),
    db.select({ n: count() }).from(s.notifications).where(eq(s.notifications.status, "pending")),
    db.select({ n: count() }).from(s.products).where(and(eq(s.products.madeToOrder, false), sql`${s.products.status} <> 'draft'`, sql`${s.products.stock} <= ${s.products.lowStock}`)),
    db.select({ n: count() }).from(s.orders).where(and(or(inArray(s.orders.status, ["confirmed", "packed"]), and(eq(s.orders.status, "pending"), eq(s.orders.paymentMethod, "cod"))), sql`not exists (select 1 from shipments sh where sh.order_id = ${s.orders.id} and sh.status <> 'cancelled')`)),
  ]);
  const all: (NavItem & { perm?: Permission })[] = [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard size={17} /> },
    { href: "/admin/analytics", label: "Analytics", icon: <ChartLine size={17} />, perm: "analytics" },
    { href: "/admin/orders", label: "Orders", icon: <Package size={17} />, perm: "orders", badge: pending.n },
    { href: "/admin/shipments", label: "Shipments", icon: <Truck size={17} />, perm: "orders", badge: toShip.n },
    { href: "/admin/returns", label: "Returns", icon: <Undo2 size={17} />, perm: "orders", badge: rets.n },
    { href: "/admin/notifications", label: "Notifications", icon: <MessageSquareText size={17} />, perm: "orders", badge: outbox.n },
    { href: "/admin/products", label: "Products", icon: <Shirt size={17} />, perm: "products" },
    { href: "/admin/inventory", label: "Inventory", icon: <Warehouse size={17} />, perm: "products", badge: low.n },
    { href: "/admin/alerts", label: "Stock alerts", icon: <BellRing size={17} />, perm: "products", badge: alerts.n },
    { href: "/admin/categories", label: "Categories", icon: <FolderTree size={17} />, perm: "categories" },
    { href: "/admin/homepage", label: "Homepage", icon: <House size={17} />, perm: "homepage" },
    { href: "/admin/journal", label: "Journal", icon: <BookOpen size={17} />, perm: "homepage" },
    { href: "/admin/stores", label: "Stores", icon: <MapPin size={17} />, perm: "homepage" },
    { href: "/admin/customers", label: "Customers", icon: <Users size={17} />, perm: "customers" },
    { href: "/admin/sales", label: "Sales", icon: <Zap size={17} />, perm: "coupons" },
    { href: "/admin/coupons", label: "Coupons", icon: <Tag size={17} />, perm: "coupons" },
    { href: "/admin/offers", label: "Offers & points", icon: <BadgePercent size={17} />, perm: "coupons" },
    { href: "/admin/gift-cards", label: "Gift cards", icon: <Gift size={17} />, perm: "coupons" },
    { href: "/admin/reviews", label: "Reviews", icon: <Star size={17} />, perm: "reviews", badge: reviews.n },
    { href: "/admin/messages", label: "Messages", icon: <Mail size={17} />, perm: "messages", badge: unread.n },
    { href: "/admin/appointments", label: "Appointments", icon: <CalendarDays size={17} />, perm: "messages", badge: appts.n },
    { href: "/admin/staff", label: "Staff & roles", icon: <ShieldCheck size={17} />, perm: "staff" },
    { href: "/admin/activity", label: "Activity log", icon: <History size={17} />, perm: "staff" },
    { href: "/admin/settings", label: "Settings", icon: <Settings size={17} />, perm: "settings" },
  ];
  const items = all.filter((i) => !i.perm || can(u, i.perm)).map(({ perm: _, ...i }) => i);
  return (
    <div className="min-h-screen bg-[#F3F1EE] lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-black/5 p-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-2">
          <Link href="/admin" className="flex items-center gap-2">
            <Logo light={false} />
          </Link>
          <span className="rounded-full bg-[#2B1018] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">{u.role === "admin" ? "Admin" : "Sub-admin"}</span>
        </div>
        <div className="mt-6">
          <AdminNav items={items} />
        </div>
        <div className="mt-6 border-t border-black/5 pt-4 text-sm">
          <p className="px-3 font-semibold">{u.name}</p>
          <p className="truncate px-3 text-xs text-[#6E5C57]">{u.email ?? u.phone}</p>
          <div className="mt-3 flex gap-2 px-3">
            <Link href="/" className="text-xs font-semibold text-[#5A1A2B]">
              View store <ArrowUpRight size={14} className="inline-block -mt-0.5" aria-hidden />
            </Link>
            <form action={logout}>
              <button className="text-xs font-semibold text-[#6E5C57] hover:text-[#2B1018]">Log out</button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 p-5 md:p-8">{children}</main>
    </div>
  );
}
