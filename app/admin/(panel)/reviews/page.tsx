import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { deleteReview, setReviewStatus } from "@/app/actions/admin";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton } from "@/components/admin/ui";
import { Stars } from "@/components/store/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("reviews");
  const { status = "pending" } = await searchParams;
  const st = (["pending", "approved", "hidden"].includes(status) ? status : "pending") as "pending" | "approved" | "hidden";
  const rows = await (await getDb()).query.reviews.findMany({ where: eq(s.reviews.status, st), orderBy: desc(s.reviews.createdAt), limit: 100, with: { product: { columns: { name: true, slug: true } }, user: { columns: { name: true, email: true } } } });
  return (
    <div>
      <PageTitle>Reviews</PageTitle>
      <div className="mb-5 flex gap-2">
        {(["pending", "approved", "hidden"] as const).map((k) => (
          <Link key={k} href={`?status=${k}`} className={"rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize " + (st === k ? "bg-[#2B1018] text-white" : "bg-white text-[#58423F]")}>
            {k}
          </Link>
        ))}
      </div>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="card flex flex-wrap gap-4 !p-5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <Stars value={r.rating} />
                <Link href={`/product/${r.product.slug}`} target="_blank" className="text-sm font-semibold hover:text-[#5A1A2B]">
                  {r.product.name}
                </Link>
              </div>
              {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
              <p className="mt-1 text-sm text-[#58423F]">{r.body}</p>
              <p className="mt-2 text-xs text-[#A2918B]">
                {r.user.name || "Customer"} {r.user.email && <>({r.user.email})</>} · {dt(r.createdAt)}
              </p>
            </div>
            <div className="flex items-start gap-2">
              {st !== "approved" && (
                <ActionButton action={setReviewStatus.bind(null, r.id, "approved")} className="bg-[#DCFCE7] text-[#166534]">
                  Approve
                </ActionButton>
              )}
              {st !== "hidden" && <ActionButton action={setReviewStatus.bind(null, r.id, "hidden")}>Hide</ActionButton>}
              <ActionButton action={deleteReview.bind(null, r.id)} confirm="Delete this review permanently?" className="text-[#B91C1C]">
                Delete
              </ActionButton>
            </div>
          </div>
        ))}
        {!rows.length && <p className="card text-center text-[#6E5C57]">Nothing here.</p>}
      </div>
    </div>
  );
}
