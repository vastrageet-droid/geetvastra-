import type { Metadata } from "next";
import Link from "next/link";
import { myReturns } from "@/app/actions/store";
import { requireUser } from "@/lib/auth";
import { inr } from "@/lib/data";
import { trackUrl } from "@/lib/delhivery";
import { refundLine, RETURN_STATUS_LABEL } from "@/lib/returns";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Returns — GeetVastra", robots: { index: false } };

export default async function Page() {
  await requireUser("/account/returns");
  const [rows, { returns }] = await Promise.all([myReturns(), getSettings()]);
  return (
    <div className="space-y-4">
      <div className="card text-sm text-[#58423F]">
        <p className="text-lg font-bold text-[#2B1018]">Returns &amp; exchanges</p>
        <p className="mt-1">
          {returns.enabled ? `You can return or exchange a delivered order within ${returns.days} days. Open the order and choose “Return or exchange”.` : "Online returns are paused right now. Please contact us."}{" "}
          <Link href="/policies/returns" className="font-semibold text-[#5A1A2B]">
            Read the policy
          </Link>
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="card text-sm text-[#6E5C57]">No return requests yet.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ r, number, total }) => (
            <li key={r.id} className="card flex flex-wrap items-center justify-between gap-3 !p-5 text-sm">
              <div>
                <Link href={`/account/orders/${number}`} className="font-semibold hover:text-[#5A1A2B]">
                  {r.type === "exchange" ? "Exchange" : "Return"} · Order {number}
                </Link>
                <p className="text-xs text-[#6E5C57]">
                  {r.reason} · requested {r.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })} · order total {inr(total)}
                </p>
                {r.pickupAwb && (
                  <p className="mt-1 text-xs">
                    Pickup:{" "}
                    <a href={trackUrl(r.pickupAwb)} target="_blank" rel="noreferrer" className="font-semibold text-[#5A1A2B] underline">
                      track {r.pickupAwb}
                    </a>
                  </p>
                )}
                {r.refundAmount != null && <p className="mt-1 text-xs font-semibold text-[#166534]">{refundLine(r)}</p>}
                {r.adminNote && <p className="mt-1 text-xs text-[#58423F]">Note from us: {r.adminNote}</p>}
              </div>
              <span className="rounded-full bg-[#FFEDD5] px-3 py-1 text-xs font-bold text-[#9A3412]">{RETURN_STATUS_LABEL[r.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
