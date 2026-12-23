import { saveSettings } from "@/app/actions/admin";
import { PageTitle } from "@/components/admin/table";
import { ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { razorpayMode } from "@/lib/razorpay";
import { delhiveryOn } from "@/lib/delhivery";
import { getSettings } from "@/lib/store";

export default async function Page() {
  await requireStaff("settings");
  const { store, shipping, tax, returns, support } = await getSettings();
  return (
    <div className="max-w-3xl">
      <PageTitle>Store settings</PageTitle>
      <section className="card mb-6 grid gap-3 text-sm sm:grid-cols-2" data-testid="integrations">
        <p className="font-bold sm:col-span-2">Connections</p>
        {[
          {
            k: "Razorpay payments",
            on: razorpayMode() !== "off",
            v: razorpayMode() === "live" ? "LIVE: real money" : razorpayMode() === "test" ? "Test keys: no real money" : "Off: online orders use test mode",
            hint: "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET · webhook URL /api/razorpay/webhook",
          },
          {
            k: "Delhivery shipping",
            on: delhiveryOn(),
            v: delhiveryOn() ? `Connected${process.env.DELHIVERY_STAGING === "1" ? " (staging)" : ""}${process.env.DELHIVERY_WEBHOOK_TOKEN ? ", with tracking webhook" : "; tracking via Refresh button"}` : "Off: enter AWB by hand",
            hint: "DELHIVERY_TOKEN, DELHIVERY_STAGING, DELHIVERY_WEBHOOK_TOKEN · webhook URL /api/courier/webhook",
          },
          { k: "WhatsApp messages", on: !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID), v: process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID ? "Sending" : "Off: messages wait in Notifications", hint: "WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID" },
          { k: "Email", on: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), v: process.env.RESEND_API_KEY && process.env.EMAIL_FROM ? "Sending" : "Off", hint: "RESEND_API_KEY, EMAIL_FROM" },
        ].map((x) => (
          <div key={x.k} className="rounded-xl bg-[#FAF6EF] p-3">
            <p className="flex items-center gap-2 font-semibold">
              <span className={"h-2 w-2 rounded-full " + (x.on ? "bg-[#16A34A]" : "bg-[#A2918B]")} /> {x.k}
            </p>
            <p className="text-xs text-[#58423F]">{x.v}</p>
            <p className="mt-1 font-mono text-[10px] text-[#A2918B]">{x.hint}</p>
          </div>
        ))}
      </section>
      <ActionForm action={saveSettings} submit="Save settings" className="space-y-6">
        <section className="card grid gap-4 sm:grid-cols-3">
          <p className="font-bold sm:col-span-3">Store</p>
          <label>
            <span className="label">Store name</span>
            <input name="storeName" defaultValue={store.name} className="input" />
          </label>
          <label>
            <span className="label">Support email</span>
            <input name="storeEmail" type="email" defaultValue={store.email} className="input" />
          </label>
          <label>
            <span className="label">Phone / WhatsApp</span>
            <input name="storePhone" defaultValue={store.phone} className="input" />
          </label>
          <label>
            <span className="label">GSTIN (for invoices)</span>
            <input name="gstin" defaultValue={store.gstin} placeholder="08ABCDE1234F1Z5" className="input font-mono uppercase" />
          </label>
          <label className="sm:col-span-2">
            <span className="label">Registered address (for invoices)</span>
            <input name="storeAddressLegal" defaultValue={store.address} className="input" />
          </label>
        </section>
        <section className="card grid gap-4 sm:grid-cols-2">
          <p className="font-bold sm:col-span-2">Shipping & payments</p>
          <label>
            <span className="label">Shipping fee ₹</span>
            <input name="fee" type="number" min={0} defaultValue={shipping.fee} className="input" />
          </label>
          <label>
            <span className="label">Free shipping above ₹</span>
            <input name="freeAbove" type="number" min={0} defaultValue={shipping.freeAbove} className="input" />
          </label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" name="codEnabled" defaultChecked={shipping.codEnabled} className="accent-[#5A1A2B]" /> Cash on delivery enabled
          </label>
          <label>
            <span className="label">COD fee ₹</span>
            <input name="codFee" type="number" min={0} defaultValue={shipping.codFee} className="input" />
          </label>
          <label>
            <span className="label">No COD above ₹ (0 = no limit)</span>
            <input name="codMax" type="number" min={0} defaultValue={shipping.codMax} className="input" />
          </label>
          <label>
            <span className="label">Standard delivery (days after dispatch)</span>
            <input name="standardDays" type="number" min={1} max={30} defaultValue={shipping.standardDays} className="input" />
          </label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" name="expressEnabled" defaultChecked={shipping.expressEnabled} className="accent-[#5A1A2B]" /> Offer express delivery
          </label>
          <label>
            <span className="label">Express fee ₹</span>
            <input name="expressFee" type="number" min={0} defaultValue={shipping.expressFee} className="input" />
          </label>
          <label>
            <span className="label">Express delivery (days after dispatch)</span>
            <input name="expressDays" type="number" min={1} max={15} defaultValue={shipping.expressDays} className="input" />
          </label>
        </section>
        <section className="card grid gap-4 sm:grid-cols-3">
          <p className="font-bold sm:col-span-3">Courier pickup (Delhivery)</p>
          <p className="-mt-2 text-xs text-[#6E5C57] sm:col-span-3">
            {delhiveryOn() ? "Delhivery is connected. The pickup location name must match your warehouse name in Delhivery One exactly." : "Delhivery is not connected: add DELHIVERY_TOKEN (from your Delhivery account manager) to .env.local. Until then, enter the AWB by hand on each order."}
          </p>
          <label>
            <span className="label">Delhivery warehouse name</span>
            <input name="pickupName" defaultValue={shipping.pickupName} className="input" />
          </label>
          <label>
            <span className="label">Pickup pincode</span>
            <input name="pickupPincode" defaultValue={shipping.pickupPincode} inputMode="numeric" maxLength={6} className="input" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["boxL", "boxB", "boxH"] as const).map((k, i) => (
              <label key={k}>
                <span className="label">{["Box L", "B", "H"][i]} cm</span>
                <input name={k} type="number" min={1} max={200} defaultValue={shipping[k]} className="input" />
              </label>
            ))}
          </div>
        </section>
        <section className="card grid gap-4 sm:grid-cols-2">
          <p className="font-bold sm:col-span-2">Tax</p>
          <label>
            <span className="label">GST %</span>
            <input name="taxPercent" type="number" min={0} max={40} defaultValue={tax.percent} className="input" />
          </label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" name="taxInclusive" defaultChecked={tax.inclusive} className="accent-[#5A1A2B]" /> Prices already include tax
          </label>
        </section>
        <section className="card grid gap-4 sm:grid-cols-2">
          <p className="font-bold sm:col-span-2">Returns &amp; support</p>
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" name="returnsEnabled" defaultChecked={returns.enabled} className="accent-[#5A1A2B]" /> Customers can request returns online
          </label>
          <label>
            <span className="label">Return window (days after delivery)</span>
            <input name="returnDays" type="number" min={1} max={60} defaultValue={returns.days} className="input" />
          </label>
          <label className="sm:col-span-2">
            <span className="label">WhatsApp chat number (shows a chat button on the store; leave empty to hide)</span>
            <input name="whatsapp" inputMode="tel" placeholder="98765 43210" defaultValue={support.whatsapp} className="input" />
          </label>
          <label className="sm:col-span-2">
            <span className="label">Store / studio address for in-person appointments (leave empty for video calls only)</span>
            <input name="storeAddress" maxLength={200} placeholder="Shop no., street, city" defaultValue={support.storeAddress} className="input" />
          </label>
        </section>
        <section className="card grid gap-4 sm:grid-cols-2">
          <p className="font-bold sm:col-span-2">Owner alerts</p>
          <p className="-mt-2 text-xs text-[#6E5C57] sm:col-span-2">
            Get a message for new orders, cancellations, return requests, customer messages, reviews to approve and low stock. Email needs Resend; phone alerts need WhatsApp Cloud API or MSG91. The admin sidebar badges always show what is waiting.
          </p>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="staffAlerts" defaultChecked={support.staffAlerts} className="accent-[#5A1A2B]" /> Send owner alerts
          </label>
          <label>
            <span className="label">Alert email (empty = store email)</span>
            <input name="alertEmail" type="email" placeholder={store.email || "owner@example.com"} defaultValue={support.alertEmail} className="input" />
          </label>
          <label>
            <span className="label">Alert phone (empty = store phone)</span>
            <input name="alertPhone" inputMode="tel" placeholder={store.phone || "98765 43210"} defaultValue={support.alertPhone} className="input" />
          </label>
        </section>
      </ActionForm>
    </div>
  );
}
