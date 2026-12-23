import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { JournalCover } from "@/components/store/journal-cover";
import { getDb, schema as s } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Journal — styling guides & lookbooks | GeetVastra",
  description: "How to measure for a custom suit, what to wear to every wedding function, and our seasonal lookbooks.",
  alternates: { canonical: "/journal" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const t = type === "blog" || type === "lookbook" ? type : null;
  const db = await getDb();
  const posts = await db
    .select()
    .from(s.posts)
    .where(and(eq(s.posts.status, "published"), ...(t ? [eq(s.posts.type, t)] : [])))
    .orderBy(desc(s.posts.publishedAt));
  const tabs: [string, string | null][] = [
    ["All", null],
    ["Guides", "blog"],
    ["Lookbooks", "lookbook"],
  ];
  return (
    <div className="mx-auto mt-10 max-w-6xl">
      <p className="eyebrow">The GeetVastra Journal</p>
      <h1 className="mt-3 text-5xl font-extrabold tracking-tight md:text-6xl">
        Notes from the <span className="grad">atelier.</span>
      </h1>
      <div className="mt-6 flex gap-2">
        {tabs.map(([label, v]) => (
          <Link key={label} href={v ? `/journal?type=${v}` : "/journal"} className={"rounded-full px-4 py-1.5 text-sm font-semibold " + (t === v ? "bg-[#2B1018] text-white" : "bg-white hover:bg-black/5")}>
            {label}
          </Link>
        ))}
      </div>
      {posts.length === 0 ? (
        <p className="card mt-8 text-center text-[#6E5C57]">No posts yet.</p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="journal-list">
          {posts.map((p, i) => (
            <Link key={p.id} href={`/journal/${p.slug}`} className="group overflow-hidden rounded-3xl bg-white transition hover:-translate-y-1">
              <JournalCover cover={p.cover} title={p.title} i={i} className="aspect-[4/3]" />
              <div className="p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A1A2B]">
                  {p.type === "lookbook" ? "Lookbook" : "Guide"} · {p.publishedAt?.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
                <p className="mt-1 text-lg font-bold leading-snug group-hover:text-[#5A1A2B]">{p.title}</p>
                <p className="mt-1 line-clamp-2 text-sm text-[#6E5C57]">{p.excerpt}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
