import type { Metadata } from "next";
import Link from "next/link";
import { JournalCover } from "@/components/store/journal-cover";
import { journal } from "@/lib/loaders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Journal — styling guides & lookbooks | GeetVastra",
  description: "How to measure for a custom suit, what to wear to every wedding function, and our seasonal lookbooks.",
  alternates: { canonical: "/journal" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const t = type === "blog" || type === "lookbook" ? type : null;
  const posts = await journal(t);
  const tabs: [string, string | null][] = [
    ["All", null],
    ["Guides", "blog"],
    ["Lookbooks", "lookbook"],
  ];
  return (
    <div className="mx-auto mt-10 max-w-6xl">
      <h1 className="mt-3 text-[2rem] md:text-[2.75rem]">
        Notes from the atelier.
      </h1>
      <div className="mt-6 flex gap-7">
        {tabs.map(([label, v]) => (
          <Link key={label} href={v ? `/journal?type=${v}` : "/journal"} className={"border-b py-1.5 transition-colors " + (t === v ? "border-wine text-wine" : "border-transparent text-soft hover:text-ink")}>
            {label}
          </Link>
        ))}
      </div>
      {posts.length === 0 ? (
        <p className="card mt-8 text-center text-soft">No posts yet.</p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="journal-list">
          {posts.map((p, i) => (
            <Link key={p.id} href={`/journal/${p.slug}`} className="group">
              <JournalCover cover={p.cover} title={p.title} i={i} className="aspect-[4/3]" />
              <div className="pt-4">
                <p className="text-sm text-soft">
                  {p.type === "lookbook" ? "Lookbook" : "Guide"}, {p.publishedAt?.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}
                </p>
                <p className="mt-1 text-lg font-semibold leading-snug group-hover:text-wine">{p.title}</p>
                <p className="mt-1 line-clamp-2 text-sm text-soft">{p.excerpt}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
