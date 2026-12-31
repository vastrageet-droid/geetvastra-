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
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-soft">
        <a href="/" className="hover:text-ink">Home</a> / <a href="/shop" className="hover:text-ink">Shop</a> / <span className="text-ink">{c.name}</span>
      </nav>
      <h1 className="mt-3 text-[2rem] md:text-[2.75rem]">{c.name}</h1>
      <p className="mt-2 max-w-lg text-sm text-soft">{c.description}</p>
      <div className="no-scrollbar mt-6 flex gap-7 overflow-x-auto">
        {cats.map((x) => (
          <a key={x.slug} href={`/category/${x.slug}`} className={"shrink-0 whitespace-nowrap " + "border-b py-1.5 transition-colors " + (x.slug === slug ? "border-wine text-wine" : "border-transparent text-soft hover:text-ink")}>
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
