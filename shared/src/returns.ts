/** Shared between the customer return form and the server action. */
export const RETURN_REASONS = ["Damaged or defective", "Colour differs from the photos", "Wrong item received", "Size or fit issue", "Changed my mind"] as const;

export const RETURN_STATUS_LABEL: Record<string, string> = {
  requested: "Requested",
  approved: "Approved — pickup scheduled",
  picked_up: "Picked up",
  refunded: "Completed",
  rejected: "Declined",
};

/** "₹4,500 refunded to your original payment · pay_123" */
export function refundLine(r: { refundAmount: number | null; refundMethod: string | null; refundRef: string | null }) {
  const amt = "₹" + (r.refundAmount ?? 0).toLocaleString("en-IN");
  if (r.refundMethod === "credit") return `${amt} store credit · gift card ${r.refundRef}`;
  if (r.refundMethod === "razorpay") return `${amt} refunded to your original payment${r.refundRef ? " · " + r.refundRef : ""}`;
  return `${amt} refunded${r.refundRef ? " · ref " + r.refundRef : ""}`;
}
