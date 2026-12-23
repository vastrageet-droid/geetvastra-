import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProduct, duplicateProduct } from "@/app/actions/admin";
import { ProductForm } from "@/components/admin/product-form";
import { ActionButton } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { listCategories } from "@/lib/store";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireStaff("products");
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const p = await (await getDb()).query.products.findFirst({ where: eq(s.products.id, Number(id) || 0) });
  if (!p) notFound();
  const cats = await listCategories(false);
  return (
    <div>
      <Link href="/admin/products" className="text-sm text-[#6E5C57]">
        <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Products
      </Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{p.name}</h1>
        <div className="flex gap-2">
          <Link href={`/product/${p.slug}`} target="_blank" className="rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-black/10 hover:bg-black/5">
            View in store <ArrowUpRight size={14} className="inline-block -mt-0.5" aria-hidden />
          </Link>
          <ActionButton action={duplicateProduct.bind(null, p.id)}>Duplicate</ActionButton>
          <ActionButton action={deleteProduct.bind(null, p.id)} confirm={`Delete "${p.name}"? Past orders keep their line items.`} className="text-[#B91C1C]">
            Delete
          </ActionButton>
        </div>
      </div>
      {created && <p className="mb-4 rounded-xl bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#065F46]">Product created.</p>}
      <ProductForm p={p} categories={cats} />
    </div>
  );
}
