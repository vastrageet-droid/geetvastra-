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
