import { desc } from "drizzle-orm";
import Link from "next/link";
import { deletePost, savePost } from "@/app/actions/admin-extra";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";

type Post = typeof s.posts.$inferSelect;

export default async function Page() {
  await requireStaff("homepage");
  const rows = await (await getDb()).select().from(s.posts).orderBy(desc(s.posts.createdAt));
  return (
    <div>
      <PageTitle count={rows.length}>Journal</PageTitle>
      <p className="-mt-3 mb-6 text-sm text-[#6E5C57]">Styling guides and lookbooks shown at /journal. Write the body in plain text: a blank line starts a new paragraph, &quot;## &quot; makes a heading, &quot;- &quot; a bullet, **bold**.</p>
      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <div className="space-y-3">
          {rows.map((p) => (
            <details key={p.id} className="card !p-0">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-5">
                <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-bold uppercase">{p.type}</span>
                <span className="flex-1 font-semibold">{p.title}</span>
                <span className="text-xs text-[#6E5C57]">{p.status === "published" ? `Published ${dt(p.publishedAt)}` : "Draft"}</span>
                {p.status === "published" && (
                  <Link href={`/journal/${p.slug}`} target="_blank" className="text-xs font-semibold text-[#5A1A2B]">
                    View
                  </Link>
                )}
              </summary>
              <div className="border-t border-black/5 p-5">
                <ActionForm action={savePost} submit="Save post">
                  <PostFields p={p} />
                </ActionForm>
                <div className="mt-3 text-right">
                  <ActionButton action={deletePost.bind(null, p.id)} confirm={`Delete "${p.title}"?`} className="text-[#B91C1C]">
                    Delete
                  </ActionButton>
                </div>
              </div>
            </details>
          ))}
        </div>
        <div className="card h-fit">
          <p className="mb-4 text-lg font-bold">New post</p>
          <ActionForm action={savePost} submit="Create post" resetOnOk>
            <PostFields />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function PostFields({ p }: { p?: Post }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <label className="col-span-2">
        <span className="label">Title</span>
        <input name="title" defaultValue={p?.title} required className="input" />
      </label>
      <label>
        <span className="label">Type</span>
        <select name="type" defaultValue={p?.type ?? "blog"} className="input">
          <option value="blog">Guide / blog</option>
          <option value="lookbook">Lookbook</option>
        </select>
      </label>
      <label>
        <span className="label">Status</span>
        <select name="status" defaultValue={p?.status ?? "draft"} className="input">
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
      </label>
      <label className="col-span-2">
        <span className="label">URL slug (optional)</span>
        <input name="slug" defaultValue={p?.slug} placeholder="from the title" className="input font-mono" />
      </label>
      <label className="col-span-2">
        <span className="label">Summary</span>
        <textarea name="excerpt" defaultValue={p?.excerpt} rows={2} maxLength={300} className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Cover image URL or image key (optional)</span>
        <input name="cover" defaultValue={p?.cover} placeholder="/uploads/... or leave empty for an illustration" className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Body</span>
        <textarea name="body" defaultValue={p?.body} rows={12} className="input font-mono text-xs" />
      </label>
      <label className="col-span-2">
        <span className="label">Products to show (slugs, comma separated)</span>
        <input name="products" defaultValue={p?.products.join(", ")} placeholder="rani-pink-patiala, jhumka-earrings" className="input font-mono text-xs" />
      </label>
    </div>
  );
}
