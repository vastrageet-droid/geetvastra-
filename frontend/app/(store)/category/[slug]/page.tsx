import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductListing } from "@/components/store/listing";
import { listCategories } from "@/lib/store";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const c = (await listCategories()).find((x) => x.slug === slug);
  return c ? { title: `${c.name} — GeetVastra`, description: c.description } : {};
}

export default async function CategoryPage({ params, searchParams }: P) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const cats = await listCategories();
  const c = cats.find((x) => x.slug === slug);
  if (!c) notFound();
  const [first, ...rest] = c.name.split(" ");
  return (
    <>
      <nav className="mt-6 text-xs text-[#A2918B]">
        <a href="/" className="hover:text-[#2B1018]">Home</a> / <a href="/shop" className="hover:text-[#2B1018]">Shop</a> / <span className="text-[#2B1018]">{c.name}</span>
      </nav>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight md:text-6xl">
        {rest.length ? first : ""} <span className="grad">{rest.length ? rest.join(" ") : first}</span>
      </h1>
      <p className="mt-2 max-w-lg text-sm text-[#6E5C57]">{c.description}</p>
      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
        {cats.map((x) => (
          <a key={x.slug} href={`/category/${x.slug}`} className={"shrink-0 rounded-full px-4 py-2 text-xs font-semibold " + (x.slug === slug ? "bg-[#5A1A2B] text-white" : "bg-white hover:bg-black/5")}>
            {x.name}
          </a>
        ))}
      </div>
      <Suspense>
        <ProductListing sp={sp} category={slug} base={`/category/${slug}`} />
      </Suspense>
    </>
  );
}
