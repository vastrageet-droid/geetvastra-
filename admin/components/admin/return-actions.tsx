"use client";

import { useState } from "react";
import { updateReturn } from "@/app/actions/admin";
import { ActionForm } from "./ui";

type Step = [value: string, label: string];

const STEPS: Record<string, Step[]> = {
  requested: [["approved", "Approve"], ["rejected", "Decline"]],
  approved: [["picked_up", "Parcel received / picked up"], ["rejected", "Decline"]],
  picked_up: [["refunded", "Complete"]],
};

/** The next step for one return: approve (with pickup), mark received, refund or close the exchange, decline. */
export function ReturnActions({
  id,
  status,
  type,
  total,
  online,
  delhivery,
  hasStoreAddress,
}: {
  id: number;
  status: string;
  type: "return" | "exchange";
  total: number;
  /** paid online through Razorpay, so the money can go back automatically */
  online: boolean;
  delhivery: boolean;
  hasStoreAddress: boolean;
}) {
  const steps = STEPS[status] ?? [];
  const [step, setStep] = useState(steps[0]?.[0] ?? "");
  const [pickup, setPickup] = useState(delhivery ? "delhivery" : "awb");
  const [method, setMethod] = useState(online ? "razorpay" : "manual");
  if (!steps.length) return null;
  const label =
    step === "approved" ? (pickup === "delhivery" ? "Approve & book pickup" : "Approve") : step === "rejected" ? "Decline request" : step === "refunded" ? (type === "exchange" ? "Close exchange" : "Issue refund") : "Mark received";
  return (
    <ActionForm action={updateReturn} submit={label} className="space-y-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Next step">
        {steps.map(([v, l]) => (
          <label key={v} className="cursor-pointer rounded-full bg-[#FAF6EF] px-3 py-1.5 text-xs font-semibold has-[:checked]:bg-[#2B1018] has-[:checked]:text-white">
            <input type="radio" name="status" value={v} checked={step === v} onChange={() => setStep(v)} className="sr-only" />
            {l}
          </label>
        ))}
      </div>

      {step === "approved" && (
        <fieldset className="space-y-1.5">
          <legend className="label">How does the parcel come back?</legend>
          {(
            [
              ["delhivery", `Book Delhivery reverse pickup${delhivery ? "" : " (connect Delhivery first)"}`, !delhivery],
              ["awb", "Other courier: enter the AWB", false],
              ["self", hasStoreAddress ? "Customer drops it at the studio" : "Customer sends it themselves", false],
            ] as const
          ).map(([v, l, off]) => (
            <label key={v} className={"flex items-center gap-2 " + (off ? "opacity-50" : "cursor-pointer")}>
              <input type="radio" name="pickup" value={v} disabled={off} checked={pickup === v} onChange={() => setPickup(v)} className="accent-[#5A1A2B]" /> {l}
            </label>
          ))}
          {pickup === "awb" && <input name="awb" placeholder="Courier AWB / tracking number" className="input !py-2" required />}
        </fieldset>
      )}

      {step === "refunded" && type === "return" && (
        <fieldset className="space-y-2">
          <legend className="label">Refund</legend>
          <label className="block">
            <span className="text-xs text-[#6E5C57]">Amount (₹, order total {total.toLocaleString("en-IN")})</span>
            <input name="amount" type="number" min={0} max={total} defaultValue={total} className="input !py-2" required />
          </label>
          {(
            [
              ["razorpay", online ? "Back to the original payment (Razorpay)" : "Razorpay (only for online-paid orders)", !online],
              ["manual", "Sent by UPI / bank transfer", false],
              ["credit", "Store credit (gift card code)", false],
            ] as const
          ).map(([v, l, off]) => (
            <label key={v} className={"flex items-center gap-2 " + (off ? "opacity-50" : "cursor-pointer")}>
              <input type="radio" name="method" value={v} disabled={off} checked={method === v} onChange={() => setMethod(v)} className="accent-[#5A1A2B]" /> {l}
            </label>
          ))}
          {method === "manual" && <input name="ref" placeholder="UPI / bank reference (UTR)" className="input !py-2" />}
          <p className="text-[11px] text-[#7A6660]">Completing restocks the pieces and marks the order returned.</p>
        </fieldset>
      )}
      {step === "refunded" && type === "exchange" && <p className="text-xs text-[#6E5C57]">Close this once the replacement has been sent (create it from a new order if the size or design changes).</p>}

      <input name="note" placeholder={step === "rejected" ? "Reason for the customer (required)" : "Note for the customer (optional)"} required={step === "rejected"} className="input !py-2" />
    </ActionForm>
  );
}
