import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { HomeEditor } from "@/components/admin/home-editor";
import { PageTitle } from "@/components/admin/table";
import * as L from "@/lib/loaders";

export default async function Page() {
  const { config, products } = await L.homepage();
  return (
    <div className="max-w-5xl">
      <PageTitle
        actions={
          <a href="/" target="_blank" className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-white">
            View homepage <ArrowUpRight size={14} className="inline-block -mt-0.5" aria-hidden />
          </a>
        }
      >
        Homepage
      </PageTitle>
      <p className="-mt-3 mb-6 max-w-3xl text-sm text-[#6E5C57]">
        Every section of the homepage is edited here. Sections point at real products, so names, prices, stock and photos stay in sync with the catalogue — a draft or deleted
        product simply drops out. Each card saves on its own and goes live immediately.
      </p>
      <HomeEditor config={config} products={products} />
    </div>
  );
}
