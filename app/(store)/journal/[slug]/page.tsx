import { ArrowLeft } from "lucide-react";
import { and, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JournalCover } from "@/components/store/journal-cover";
import { Markdown } from "@/components/store/md";
import { ProductCard } from "@/components/store/ui";
import { getUser } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { listProducts, wishlistIds } from "@/lib/store";

export const dynamic = "force-dynamic";

async function getPost(slug: string) {
  const db = await getDb();
  return db.query.posts.findFirst({ where: and(eq(s.posts.slug, slug), eq(s.posts.status, "published")) });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPost((await params).slug);
  if (!p) return { title: "Journal — GeetVastra" };
  return { title: `${p.title} — GeetVastra Journal`, description: p.excerpt, alternates: { canonical: `/journal/${p.slug}` }, openGraph: { type: "article", title: p.title, description: p.excerpt } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPost((await params).slug);
  if (!p) notFound();
  const db = await getDb();
  const ids = p.products.length ? (await db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(inArray(s.products.slug, p.products))) : [];
  const [{ items }, u] = await Promise.all([ids.length ? listProducts({ ids: ids.map((x) => x.id) }) : Promise.resolve({ items: [] as Awaited<ReturnType<typeof listProducts>>["items"] }), getUser()]);
  const wished = await wishlistIds(u?.id);
  const ordered = p.products.map((sl) => items.find((x) => x.slug === sl)).filter((x) => !!x);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.excerpt,
    datePublished: p.publishedAt?.toISOString(),
    author: { "@type": "Organization", name: "GeetVastra" },
    publisher: { "@type": "Organization", name: "GeetVastra" },
  };
  return (
    <article className="mx-auto mt-8 max-w-6xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Link href="/journal" className="inline-flex items-center gap-1 text-sm font-semibold text-[#6E5C57] hover:text-[#5A1A2B]">
        <ArrowLeft size={14} aria-hidden /> Journal
      </Link>
      <header className="mx-auto mt-4 max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[#5A1A2B]">
          {p.type === "lookbook" ? "Lookbook" : "Guide"} · {p.publishedAt?.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl" data-testid="post-title">
          {p.title}
        </h1>
        <p className="mt-3 text-lg text-[#6E5C57]">{p.excerpt}</p>
      </header>
      <JournalCover cover={p.cover} title={p.title} className="mx-auto mt-8 aspect-[16/7] max-w-5xl rounded-3xl" />
      <div className="mx-auto mt-10 max-w-2xl">
        <Markdown text={p.body} />
      </div>
      {ordered.length > 0 && (
        <section className="mt-16">
          <h2 className="text-3xl font-extrabold tracking-tight">{p.type === "lookbook" ? "Shop the look" : "Pieces from this guide"}</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {ordered.map((x, i) => (
              <ProductCard key={x.id} p={x} wished={wished.includes(x.id)} i={i} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
