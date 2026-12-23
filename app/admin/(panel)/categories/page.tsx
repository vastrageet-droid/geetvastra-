import { deleteCategory, saveCategory } from "@/app/actions/admin";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { PageTitle } from "@/components/admin/table";
import { requireStaff } from "@/lib/auth";
import { listCategories } from "@/lib/store";

export default async function Page() {
  await requireStaff("categories");
  const cats = await listCategories(false);
  return (
    <div>
      <PageTitle count={cats.length}>Categories</PageTitle>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {cats.map((c) => (
            <details key={c.id} className="card !p-0">
              <summary className="flex cursor-pointer items-center gap-4 p-5">
                <span className="flex-1">
                  <span className="font-semibold">{c.name}</span>
                  <span className="ml-2 text-xs text-[#A2918B]">/category/{c.slug}</span>
                </span>
                <span className="text-xs text-[#6E5C57]">{c.productCount} products</span>
                {!c.active && <span className="rounded-full bg-[#F2EBE0] px-2 py-0.5 text-[11px] font-bold">Hidden</span>}
                <span className="text-xs font-semibold text-[#5A1A2B]">Edit</span>
              </summary>
              <div className="border-t border-black/5 p-5">
                <ActionForm action={saveCategory} submit="Save category">
                  <CategoryFields c={c} />
                </ActionForm>
                <div className="mt-3 text-right">
                  <ActionButton action={deleteCategory.bind(null, c.id)} confirm={`Delete "${c.name}"? Its ${c.productCount} products stay but lose their category.`} className="text-[#B91C1C]">
                    Delete category
                  </ActionButton>
                </div>
              </div>
            </details>
          ))}
        </div>
        <div className="card h-fit">
          <p className="mb-4 text-lg font-bold">New category</p>
          <ActionForm action={saveCategory} submit="Create" resetOnOk>
            <CategoryFields />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function CategoryFields({ c }: { c?: { id: number; name: string; slug: string; description: string; sortOrder: number; active: boolean } }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label>
        <span className="label">Name</span>
        <input name="name" defaultValue={c?.name} required className="input" />
      </label>
      <label>
        <span className="label">Slug</span>
        <input name="slug" defaultValue={c?.slug} placeholder="auto" className="input" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Description</span>
        <textarea name="description" defaultValue={c?.description} rows={2} className="input" />
      </label>
      <label>
        <span className="label">Sort order</span>
        <input name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} className="input" />
      </label>
      <label className="flex items-center gap-2 self-end pb-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="accent-[#5A1A2B]" /> Visible in store
      </label>
    </div>
  );
}
