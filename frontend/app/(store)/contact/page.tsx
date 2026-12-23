import type { Metadata } from "next";
import { ContactForm } from "@/components/store/forms";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Contact us — GeetVastra" };

export default async function Page() {
  const { store } = await getSettings();
  return (
    <div className="mx-auto mt-10 grid max-w-5xl gap-10 md:grid-cols-[1fr_1.3fr]">
      <div>
        <h1 className="text-5xl font-extrabold tracking-tight">
          Talk to <span className="grad">us</span>
        </h1>
        <p className="mt-4 text-[#58423F]">Questions about a weave, sizing, a bridal trousseau or an order? We reply within one working day.</p>
        <dl className="mt-8 space-y-4 text-sm">
          <div>
            <dt className="eyebrow">Email</dt>
            <dd className="mt-1 font-semibold">{store.email}</dd>
          </div>
          <div>
            <dt className="eyebrow">Phone / WhatsApp</dt>
            <dd className="mt-1 font-semibold">{store.phone}</dd>
          </div>
          <div>
            <dt className="eyebrow">Hours</dt>
            <dd className="mt-1 font-semibold">Mon–Sat, 10am–7pm IST</dd>
          </div>
        </dl>
      </div>
      <ContactForm />
    </div>
  );
}
