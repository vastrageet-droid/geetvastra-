export const PERMISSIONS = [
  { key: "analytics", label: "Dashboard & analytics" },
  { key: "products", label: "Products & inventory" },
  { key: "categories", label: "Categories" },
  { key: "homepage", label: "Homepage content" },
  { key: "orders", label: "Orders" },
  { key: "customers", label: "Customers" },
  { key: "coupons", label: "Coupons" },
  { key: "reviews", label: "Reviews" },
  { key: "messages", label: "Messages & subscribers" },
  { key: "settings", label: "Store settings (admin only)" },
  { key: "staff", label: "Staff & sub-admins (admin only)" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];

/** Permissions a sub-admin can be granted. */
export const GRANTABLE = PERMISSIONS.filter((p) => p.key !== "settings" && p.key !== "staff");

export const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"] as const;

/** The parts of a user that decide what they may do (works for the full user row too). */
type RoleHolder = { role: string; permissions: readonly string[] } | null | undefined;

export const isStaff = (u: RoleHolder) => !!u && (u.role === "admin" || u.role === "sub_admin");

export function can(u: RoleHolder, perm: Permission) {
  if (!u) return false;
  if (u.role === "admin") return true;
  if (u.role !== "sub_admin") return false;
  if (perm === "staff" || perm === "settings") return false;
  return u.permissions.includes(perm);
}
