import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductListing } from "@/components/store/listing";
import { PageHead } from "@/components/store/page-head";
import { listCategories } from "@/lib/store";
import { STYLE_BANNERS } from "@gv/shared/photos";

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
      <PageHead
        title={c.name}
        text={c.description}
        image={c.image || STYLE_BANNERS[c.slug]}
        crumb={
          <nav aria-label="Breadcrumb" className="mb-3 text-sm">
            <a href="/" className="hover:underline">Home</a> / <a href="/shop" className="hover:underline">Shop</a> / <span>{c.name}</span>
          </nav>
        }
      />
      <div className="no-scrollbar flex gap-7 overflow-x-auto">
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
