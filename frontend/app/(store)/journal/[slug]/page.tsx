import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JournalCover } from "@/components/store/journal-cover";
import { Markdown } from "@/components/store/md";
import { ProductCard } from "@/components/store/ui";
import { journalPost } from "@/lib/loaders";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = (await journalPost((await params).slug))?.post;
  if (!p) return { title: "Journal — GeetVastra" };
  return { title: `${p.title} — GeetVastra Journal`, description: p.excerpt, alternates: { canonical: `/journal/${p.slug}` }, openGraph: { type: "article", title: p.title, description: p.excerpt } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const d = await journalPost((await params).slug);
  if (!d) notFound();
  const { post: p, products: ordered, wished } = d;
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
