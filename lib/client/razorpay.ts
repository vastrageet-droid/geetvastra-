"use client";

type RzpResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RzpOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  prefill: { name?: string; email?: string; contact?: string };
  theme: { color: string };
  handler: (r: RzpResponse) => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (o: RzpOptions) => { open: () => void; on: (e: string, cb: (r: { error?: { description?: string } }) => void) => void };
  }
}

let loading: Promise<void> | null = null;
function load() {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => res();
    s.onerror = () => {
      loading = null;
      rej(new Error("Could not load the payment window. Check your connection and try again."));
    };
    document.body.appendChild(s);
  });
  return loading;
}

/** Opens Razorpay Checkout. Resolves with the signed response, or null if the customer closed it. */
export async function payWithRazorpay(p: { key: string; orderId: string; amount: number; description: string; name?: string; email?: string; phone?: string }): Promise<RzpResponse | null> {
  await load();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: p.key,
      order_id: p.orderId,
      amount: p.amount * 100,
      currency: "INR",
      name: "GeetVastra",
      description: p.description,
      prefill: { name: p.name, email: p.email || undefined, contact: p.phone },
      theme: { color: "#C2185B" },
      handler: (r) => resolve(r),
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.open();
  });
}
