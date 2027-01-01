import { relations } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export type Role = "customer" | "sub_admin" | "admin";
export type SilkColors = { body: string; border: string; accent: string };
export type OrderStatus = "pending" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type Address = { name: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string };

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Optional for phone (OTP) accounts; staff accounts log in with email + password. */
  email: text("email").unique(),
  /** E.164, e.g. +919876543210. Verified when phoneVerified is true. */
  phone: text("phone").unique(),
  phoneVerified: boolean("phone_verified").notNull().default(false),
  firebaseUid: text("firebase_uid").unique(),
  passwordHash: text("password_hash"),
  role: text("role").$type<Role>().notNull().default("customer"),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  blocked: boolean("blocked").notNull().default(false),
  /** bumped to sign the user out everywhere (password change, block, role change) */
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  image: text("image"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    line: text("line").notNull().default(""),
    description: text("description").notNull().default(""),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    kind: text("kind").notNull().default("suit"),
    price: integer("price").notNull(),
    mrp: integer("mrp"),
    stock: integer("stock").notNull().default(10),
    colors: jsonb("colors").$type<SilkColors>().notNull(),
    pattern: text("pattern").notNull().default("plain"),
    fabric: text("fabric").notNull().default("Pure silk"),
    occasion: text("occasion").notNull().default("Festive"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    featured: boolean("featured").notNull().default(false),
    /** Sizes offered, e.g. ["XS","S","M"]. Empty = one size (dupattas, accessories). */
    sizes: jsonb("sizes").$type<string[]>().notNull().default([]),
    /** Offer "Custom" sizing with the buyer's own measurements. */
    customSize: boolean("custom_size").notNull().default(true),
    /** Stitched after the order: never runs out of stock, ships in dispatchDays. */
    madeToOrder: boolean("made_to_order").notNull().default(true),
    dispatchDays: integer("dispatch_days").notNull().default(10),
    /** What comes in the set, e.g. "Kurta, Salwar, Dupatta". */
    pieces: text("pieces").notNull().default(""),
    /** Craft / embroidery, e.g. "Gota patti and dabka hand embroidery". */
    work: text("work").notNull().default(""),
    care: text("care").notNull().default("Dry clean only"),
    /** e.g. "Model is 5'6\" and wears size S" */
    modelInfo: text("model_info").notNull().default(""),
    /** Ready-to-ship stock per size, e.g. {"S":2,"M":4}. Empty = one stock count for the product. */
    sizeStock: jsonb("size_stock").$type<Record<string, number>>().notNull().default({}),
    /** Alert when ready-to-ship stock falls to this level. */
    lowStock: integer("low_stock").notNull().default(3),
    sku: text("sku").notNull().default(""),
    /** Packed weight for shipping, in grams. */
    weightGrams: integer("weight_grams").notNull().default(800),
    /** GST HSN code for the invoice. */
    hsn: text("hsn").notNull().default("6204"),
    status: text("status").$type<"active" | "draft">().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

export const addresses = pgTable("addresses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  line1: text("line1").notNull(),
  line2: text("line2"),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pincode: text("pincode").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
});

export const wishlist = pgTable(
  "wishlist",
  {
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.productId] })],
);

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  status: text("status").$type<"pending" | "approved" | "hidden">().notNull().default("pending"),
  helpful: integer("helpful").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  type: text("type").$type<"percent" | "flat" | "shipping">().notNull().default("percent"),
  value: integer("value").notNull(),
  minOrder: integer("min_order").notNull().default(0),
  maxDiscount: integer("max_discount"),
  usageLimit: integer("usage_limit"),
  used: integer("used").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  /** "all" | "categories" | "products": which bag lines the discount applies to */
  appliesTo: text("applies_to").$type<"all" | "categories" | "products">().notNull().default("all"),
  categoryIds: jsonb("category_ids").$type<number[]>().notNull().default([]),
  productSlugs: jsonb("product_slugs").$type<string[]>().notNull().default([]),
  firstOrderOnly: boolean("first_order_only").notNull().default(false),
  perUserLimit: integer("per_user_limit"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  /** shown in "Available offers" at checkout */
  public: boolean("public").notNull().default(true),
  description: text("description").notNull().default(""),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email").notNull().default(""),
    address: jsonb("address").$type<Address>().notNull(),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    shipping: integer("shipping").notNull().default(0),
    tax: integer("tax").notNull().default(0),
    total: integer("total").notNull(),
    couponCode: text("coupon_code"),
    paymentMethod: text("payment_method").$type<"cod" | "online">().notNull().default("cod"),
    paymentStatus: text("payment_status").$type<PaymentStatus>().notNull().default("pending"),
    status: text("status").$type<OrderStatus>().notNull().default("pending"),
    tracking: text("tracking"),
    notes: text("notes"),
    giftWrap: boolean("gift_wrap").notNull().default(false),
    giftMessage: text("gift_message"),
    /** automatic "spend more, save more" discount */
    tierDiscount: integer("tier_discount").notNull().default(0),
    /** loyalty points redeemed (1 point = ₹1) */
    pointsUsed: integer("points_used").notNull().default(0),
    giftCardCode: text("gift_card_code"),
    giftCardAmount: integer("gift_card_amount").notNull().default(0),
    /** payment gateway ids (Razorpay order / payment) */
    gatewayOrderId: text("gateway_order_id"),
    paymentRef: text("payment_ref"),
    shippingMethod: text("shipping_method").$type<"standard" | "express">().notNull().default("standard"),
    refundRef: text("refund_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_created_idx").on(t.createdAt)],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  variant: text("variant"),
  price: integer("price").notNull(),
  qty: integer("qty").notNull(),
  color: text("color"),
});

export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    path: text("path"),
    productId: integer("product_id"),
    sessionId: text("session_id"),
    userId: integer("user_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("events_created_idx").on(t.createdAt), index("events_type_idx").on(t.type)],
);

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  /** "" when the customer gave only a mobile number */
  email: text("email").notNull(),
  subject: text("subject").notNull().default(""),
  body: text("body").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** People who asked to hear about new collections: a mobile number, with an email if they gave one. */
export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  phone: text("phone").unique(),
  email: text("email").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AppointmentStatus = "requested" | "confirmed" | "done" | "cancelled";
/** Video-call or store-visit styling appointments. */
export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    mode: text("mode").$type<"video" | "store">().notNull().default("video"),
    purpose: text("purpose").notNull().default("Styling"),
    date: text("date").notNull(),
    slot: text("slot").notNull(),
    notes: text("notes").notNull().default(""),
    store: text("store").notNull().default(""),
    status: text("status").$type<AppointmentStatus>().notNull().default("requested"),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("appointments_date_idx").on(t.date)],
);

/** "Notify me when it is back" requests for sold-out products. */
export const stockAlerts = pgTable(
  "stock_alerts",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    contact: text("contact").notNull(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stock_alerts_product_idx").on(t.productId)],
);

export type ReturnStatus = "requested" | "approved" | "picked_up" | "refunded" | "rejected";
export const returns = pgTable(
  "returns",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").$type<"return" | "exchange">().notNull().default("return"),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    status: text("status").$type<ReturnStatus>().notNull().default("requested"),
    adminNote: text("admin_note"),
    /** Customer photos (uploads), e.g. of a damaged piece. */
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    /** Delhivery reverse-pickup AWB, or one entered by hand. */
    pickupAwb: text("pickup_awb"),
    refundAmount: integer("refund_amount"),
    refundMethod: text("refund_method").$type<"razorpay" | "manual" | "credit">(),
    /** Razorpay refund id, UPI/bank reference, or the store-credit gift card code. */
    refundRef: text("refund_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("returns_order_idx").on(t.orderId)],
);

/** Loyalty points ledger: balance = sum(points). */
export const loyalty = pgTable(
  "loyalty_ledger",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    points: integer("points").notNull(),
    reason: text("reason").$type<"welcome" | "earned" | "redeemed" | "refund" | "reversed" | "adjust">().notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("loyalty_user_idx").on(t.userId)],
);

export const giftCards = pgTable("gift_cards", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  initial: integer("initial").notNull(),
  balance: integer("balance").notNull(),
  purchaserId: integer("purchaser_id").references(() => users.id, { onDelete: "set null" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  recipientName: text("recipient_name").notNull().default(""),
  recipientContact: text("recipient_contact").notNull().default(""),
  message: text("message").notNull().default(""),
  status: text("status").$type<"active" | "disabled" | "unpaid">().notNull().default("active"),
  gatewayOrderId: text("gateway_order_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Outbox of customer messages (WhatsApp / SMS / email). Unsent ones can be sent by hand from admin. */
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    channel: text("channel").$type<"whatsapp" | "sms" | "email">().notNull(),
    to: text("to").notNull(),
    event: text("event").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    status: text("status").$type<"sent" | "failed" | "pending">().notNull().default("pending"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_created_idx").on(t.createdAt)],
);

/** Journal: blog posts and lookbooks. */
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  type: text("type").$type<"blog" | "lookbook">().notNull().default("blog"),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  body: text("body").notNull().default(""),
  cover: text("cover").notNull().default(""),
  products: jsonb("products").$type<string[]>().notNull().default([]),
  status: text("status").$type<"draft" | "published">().notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  phone: text("phone").notNull().default(""),
  hours: text("hours").notNull().default(""),
  mapUrl: text("map_url").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

/** Every stock change, for the inventory history. */
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull().default(""),
    delta: integer("delta").notNull(),
    after: integer("after").notNull(),
    reason: text("reason").$type<"order" | "cancel" | "return" | "manual" | "restock" | "import" | "count">().notNull(),
    note: text("note"),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    userName: text("user_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stock_movements_product_idx").on(t.productId)],
);

/** Scheduled sales: while live, product prices are lowered and the old price shows struck through. */
export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  percent: integer("percent").notNull(),
  scope: text("scope").$type<"all" | "categories" | "products">().notNull().default("all"),
  categoryIds: jsonb("category_ids").$type<number[]>().notNull().default([]),
  productSlugs: jsonb("product_slugs").$type<string[]>().notNull().default([]),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  banner: text("banner").notNull().default(""),
  status: text("status").$type<"scheduled" | "live" | "ended">().notNull().default("scheduled"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const saleItems = pgTable(
  "sale_items",
  {
    saleId: integer("sale_id").notNull().references(() => sales.id, { onDelete: "cascade" }),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    originalPrice: integer("original_price").notNull(),
    originalMrp: integer("original_mrp"),
    salePrice: integer("sale_price").notNull(),
  },
  (t) => [primaryKey({ columns: [t.saleId, t.productId] })],
);

/** Courier shipments (booked with Delhivery from the admin, or entered by hand). */
export const shipments = pgTable(
  "shipments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    provider: text("provider").$type<"delhivery" | "manual">().notNull().default("manual"),
    courier: text("courier").notNull().default(""),
    awb: text("awb").notNull().default(""),
    trackingUrl: text("tracking_url").notNull().default(""),
    labelUrl: text("label_url").notNull().default(""),
    providerOrderId: text("provider_order_id"),
    providerShipmentId: text("provider_shipment_id"),
    weightGrams: integer("weight_grams").notNull().default(0),
    status: text("status").notNull().default("created"),
    lastEvent: text("last_event"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("shipments_order_idx").on(t.orderId), index("shipments_awb_idx").on(t.awb)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  userName: text("user_name"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  meta: jsonb("meta").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* relations */
export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  reviews: many(reviews),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }));
export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  events: many(orderEvents),
  user: one(users, { fields: [orders.userId], references: [users.id] }),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({ order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }) }));
export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(products, { fields: [reviews.productId], references: [products.id] }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
}));
export const usersRelations = relations(users, ({ many }) => ({ orders: many(orders), addresses: many(addresses) }));
export const addressesRelations = relations(addresses, ({ one }) => ({ user: one(users, { fields: [addresses.userId], references: [users.id] }) }));
