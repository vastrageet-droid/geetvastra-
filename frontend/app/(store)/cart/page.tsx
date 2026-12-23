import type { Metadata } from "next";
import { CartPage } from "@/components/store/checkout";
import { PageTracker } from "@/components/store/ui";

export const metadata: Metadata = { title: "Your cart — GeetVastra", robots: { index: false } };

export default function Page() {
  return (
    <>
      <PageTracker />
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight md:text-6xl">
        Your <span className="grad">cart</span>
      </h1>
      <CartPage />
    </>
  );
}
