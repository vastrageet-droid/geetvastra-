/**
 * Delhivery B2C API (direct, no aggregator). Ask your Delhivery account manager for an API token
 * and register your warehouse (pickup location) in the Delhivery One panel.
 *   DELHIVERY_TOKEN           API token (sent as "Authorization: Token <token>")
 *   DELHIVERY_STAGING=1       use the staging server while testing
 *   DELHIVERY_WEBHOOK_TOKEN   shared secret for /api/courier/webhook (x-api-key header)
 * Without a token every call is skipped and admins enter courier / AWB by hand.
 */
const BASE = () => (process.env.DELHIVERY_STAGING === "1" ? "https://staging-express.delhivery.com" : "https://track.delhivery.com");

export const delhiveryOn = () => !!process.env.DELHIVERY_TOKEN;
export const trackUrl = (awb: string) => `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;

async function call<T>(path: string, init: { method?: string; json?: unknown; form?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Token ${process.env.DELHIVERY_TOKEN}`, Accept: "application/json" };
  let body: string | undefined;
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  } else if (init.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(init.form).toString();
  }
  const r = await fetch(`${BASE()}${path}`, { method: init.method ?? (body ? "POST" : "GET"), headers, body, signal: AbortSignal.timeout(20000), cache: "no-store" });
  const text = await r.text();
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    j = { raw: text };
  }
  if (r.status === 401 || r.status === 403) throw new Error("Delhivery refused the API token. Check DELHIVERY_TOKEN (and DELHIVERY_STAGING for test tokens).");
  if (!r.ok) throw new Error(`Delhivery: ${(j as { error?: string; detail?: string }).error ?? (j as { detail?: string }).detail ?? r.status}`);
  return j as T;
}

export type ShipOrder = {
  number: string;
  address: { name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string };
  items: { name: string; qty: number; hsn: string }[];
  cod: boolean;
  total: number;
  weightGrams: number;
  box: { l: number; b: number; h: number };
  pickup: string;
  express: boolean;
  gstin?: string;
};

/** Creates the shipment (Delhivery assigns the waybill / AWB) and asks for a pickup. */
export async function createShipment(o: ShipOrder) {
  const shipment = {
    name: o.address.name,
    add: [o.address.line1, o.address.line2].filter(Boolean).join(", "),
    pin: o.address.pincode,
    city: o.address.city,
    state: o.address.state,
    country: "India",
    phone: o.address.phone,
    order: o.number,
    payment_mode: o.cod ? "COD" : "Prepaid",
    cod_amount: o.cod ? String(o.total) : "0",
    total_amount: String(o.total),
    products_desc: o.items.map((i) => `${i.name} x${i.qty}`).join(", ").slice(0, 200),
    hsn_code: [...new Set(o.items.map((i) => i.hsn))].join(","),
    quantity: String(o.items.reduce((a, i) => a + i.qty, 0)),
    weight: String(Math.max(100, Math.round(o.weightGrams))),
    shipment_length: String(o.box.l),
    shipment_width: String(o.box.b),
    shipment_height: String(o.box.h),
    shipping_mode: o.express ? "Express" : "Surface",
    seller_gst_tin: o.gstin ?? "",
    waybill: "",
  };
  const res = await call<{ success?: boolean; rmk?: string; packages?: { waybill?: string; status?: string; remarks?: string[] | string }[] }>("/api/cmu/create.json", {
    form: { format: "json", data: JSON.stringify({ shipments: [shipment], pickup_location: { name: o.pickup } }) },
  });
  const pkg = res.packages?.[0];
  const awb = pkg?.waybill ?? "";
  if (!res.success || !awb) {
    const why = [pkg?.remarks, res.rmk].flat().filter(Boolean).join(" ");
    throw new Error(`Delhivery didn't accept the shipment: ${why || "unknown reason"}`);
  }
  // A pickup request is per warehouse per day; Delhivery merges repeats, so failures here are not fatal.
  await requestPickup(o.pickup).catch(() => null);
  return { awb, courier: o.express ? "Delhivery Express" : "Delhivery", labelUrl: await labelUrl(awb).catch(() => "") };
}

/**
 * Reverse pickup for a return/exchange: the courier collects from the customer's address and
 * delivers to our registered warehouse (pickup_location). No cash is collected.
 */
export async function createReturnPickup(o: { number: string; address: ShipOrder["address"]; items: ShipOrder["items"]; total: number; weightGrams: number; box: ShipOrder["box"]; pickup: string }) {
  const shipment = {
    name: o.address.name,
    add: [o.address.line1, o.address.line2].filter(Boolean).join(", "),
    pin: o.address.pincode,
    city: o.address.city,
    state: o.address.state,
    country: "India",
    phone: o.address.phone,
    order: `${o.number}-R${Date.now().toString(36).slice(-4).toUpperCase()}`,
    payment_mode: "Pickup",
    cod_amount: "0",
    total_amount: String(o.total),
    products_desc: o.items.map((i) => `${i.name} x${i.qty}`).join(", ").slice(0, 200),
    quantity: String(o.items.reduce((a, i) => a + i.qty, 0)),
    weight: String(Math.max(100, Math.round(o.weightGrams))),
    shipment_length: String(o.box.l),
    shipment_width: String(o.box.b),
    shipment_height: String(o.box.h),
    shipping_mode: "Surface",
    waybill: "",
  };
  const res = await call<{ success?: boolean; rmk?: string; packages?: { waybill?: string; remarks?: string[] | string }[] }>("/api/cmu/create.json", {
    form: { format: "json", data: JSON.stringify({ shipments: [shipment], pickup_location: { name: o.pickup } }) },
  });
  const pkg = res.packages?.[0];
  const awb = pkg?.waybill ?? "";
  if (!res.success || !awb) {
    const why = [pkg?.remarks, res.rmk].flat().filter(Boolean).join(" ");
    throw new Error(`Delhivery didn't accept the return pickup: ${why || "unknown reason"}`);
  }
  return { awb };
}

export async function requestPickup(location: string, packages = 1) {
  const now = new Date(Date.now() + 5.5 * 3600000); // IST clock
  const tomorrow = now.getUTCHours() >= 14;
  const d = new Date(now.getTime() + (tomorrow ? 86400000 : 0));
  await call("/fm/request/new/", { json: { pickup_location: location, pickup_date: d.toISOString().slice(0, 10), pickup_time: tomorrow ? "11:00:00" : "16:00:00", expected_package_count: packages } });
}

/** Link to the printable shipping label (PDF). */
export async function labelUrl(awb: string) {
  const j = await call<{ packages?: { pdf_download_link?: string }[] }>(`/api/p/packing_slip?wbns=${encodeURIComponent(awb)}&pdf=true`);
  return j.packages?.[0]?.pdf_download_link ?? "";
}

export async function trackAwb(awb: string) {
  const j = await call<{ ShipmentData?: { Shipment?: { Status?: { Status?: string; StatusLocation?: string; Instructions?: string; StatusDateTime?: string } } }[] }>(
    `/api/v1/packages/json/?waybill=${encodeURIComponent(awb)}`,
  );
  const st = j.ShipmentData?.[0]?.Shipment?.Status;
  return { status: st?.Status ?? "", last: st ? { activity: st.Instructions || st.Status || "", location: st.StatusLocation ?? "" } : null, url: trackUrl(awb) };
}

export async function cancelShipment(awb: string) {
  await call("/api/p/edit", { json: { waybill: awb, cancellation: "true" } });
}

/** Whether Delhivery delivers to a pincode (and takes COD there); null when off or on error. */
export async function serviceability(pin: string) {
  if (!delhiveryOn()) return null;
  try {
    const j = await call<{ delivery_codes?: { postal_code?: { pre_paid?: string; cod?: string; remarks?: string } }[] }>(`/c/api/pin-codes/json/?filter_codes=${pin}`);
    const pc = j.delivery_codes?.[0]?.postal_code;
    if (!pc || pc.remarks?.toLowerCase().includes("embargo") || (pc.pre_paid !== "Y" && pc.cod !== "Y")) return { serviceable: false as const };
    return { serviceable: true as const, cod: pc.cod === "Y" };
  } catch {
    return null;
  }
}

/** Map a Delhivery status to our order status (or null if it doesn't move the order). */
export function orderStatusFor(status: string): "shipped" | "delivered" | null {
  const s = status.toUpperCase();
  if (s === "DELIVERED") return "delivered";
  if (/IN TRANSIT|DISPATCHED|PENDING|PICKED|OUT FOR DELIVERY/.test(s)) return "shipped";
  return null;
}
