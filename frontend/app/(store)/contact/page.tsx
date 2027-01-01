import type { Metadata } from "next";
import { PageHead } from "@/components/store/page-head";
import { ContactForm } from "@/components/store/forms";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Contact us — GeetVastra" };

export default async function Page() {
  const { store } = await getSettings();
  return (
    <>
    <PageHead title="Talk to us" text="Questions about a fabric, sizing, wedding suits or an order? We reply within one working day." image="/images/people/w-green.webp" />
    <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1fr_1.3fr]">
      <div>
        <dl className=" space-y-4 text-sm">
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
    </>
  );
}
