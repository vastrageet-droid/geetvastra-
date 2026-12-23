import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { requireStaff } from "@/lib/auth";
import { listCategories } from "@/lib/store";

export default async function Page() {
  await requireStaff("products");
  const cats = await listCategories(false);
  return (
    <div>
      <Link href="/admin/products" className="text-sm text-[#6E5C57]">
        <ArrowLeft size={14} className="inline-block -mt-0.5" aria-hidden /> Products
      </Link>
      <h1 className="mb-6 mt-2 text-3xl font-extrabold tracking-tight">New product</h1>
      <ProductForm categories={cats} />
    </div>
  );
}
