import { count, desc } from "drizzle-orm";
import { Pager, PageTitle, dtt } from "@/components/admin/table";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

const PER = 50;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("staff");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await getDb();
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(s.auditLog).orderBy(desc(s.auditLog.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: count() }).from(s.auditLog),
  ]);
  return (
    <div>
      <PageTitle count={n}>Activity log</PageTitle>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-black/5 text-left text-xs text-[#6E5C57]">
            <tr>
              <th className="p-4 font-medium">When</th>
              <th className="p-4 font-medium">Who</th>
              <th className="p-4 font-medium">Action</th>
              <th className="p-4 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-black/5 last:border-0">
                <td className="whitespace-nowrap p-4 text-[#6E5C57]">{dtt(r.createdAt)}</td>
                <td className="p-4 font-medium">{r.userName ?? "—"}</td>
                <td className="p-4">
                  <span className="capitalize">{r.action}</span> <span className="text-[#6E5C57]">{r.entity}</span> {r.entityId && <span className="font-mono text-xs">#{r.entityId}</span>}
                </td>
                <td className="max-w-sm truncate p-4 font-mono text-xs text-[#6E5C57]">{r.meta ? JSON.stringify(r.meta) : ""}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="p-10 text-center text-[#6E5C57]">
                  No admin activity yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={n} per={PER} sp={sp} />
    </div>
  );
}
