import { deleteStore, saveStore } from "@/app/actions/admin-extra";
import { PageTitle } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { listStores } from "@/lib/stores";

type Store = Awaited<ReturnType<typeof listStores>>[number];

export default async function Page() {
  await requireStaff("homepage");
  const rows = await listStores(false);
  return (
    <div>
      <PageTitle count={rows.length}>Stores</PageTitle>
      <p className="-mt-3 mb-6 text-sm text-[#6E5C57]">Shown at /stores and offered for store-visit appointments. Inactive stores are hidden.</p>
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-3">
          {rows.map((x) => (
            <details key={x.id} className="card !p-0">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-5">
                <span className="flex-1 font-semibold">{x.name}</span>
                <span className="text-xs text-[#6E5C57]">{x.city}</span>
                <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold " + (x.active ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F2EBE0] text-[#3F2A2C]")}>{x.active ? "Live" : "Hidden"}</span>
              </summary>
              <div className="border-t border-black/5 p-5">
                <ActionForm action={saveStore} submit="Save store">
                  <StoreFields x={x} />
                </ActionForm>
                <div className="mt-3 text-right">
                  <ActionButton action={deleteStore.bind(null, x.id)} confirm={`Delete ${x.name}?`} className="text-[#B91C1C]">
                    Delete
                  </ActionButton>
                </div>
              </div>
            </details>
          ))}
        </div>
        <div className="card h-fit">
          <p className="mb-4 text-lg font-bold">Add a store</p>
          <ActionForm action={saveStore} submit="Add store" resetOnOk>
            <StoreFields />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function StoreFields({ x }: { x?: Store }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={x?.id ?? ""} />
      <label className="col-span-2">
        <span className="label">Name</span>
        <input name="name" defaultValue={x?.name} required className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Address</span>
        <textarea name="address" defaultValue={x?.address} rows={2} required className="input" />
      </label>
      <label>
        <span className="label">City</span>
        <input name="city" defaultValue={x?.city} required className="input" />
      </label>
      <label>
        <span className="label">Phone</span>
        <input name="phone" defaultValue={x?.phone} className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Hours</span>
        <input name="hours" defaultValue={x?.hours} placeholder="Mon–Sat, 11 AM – 8 PM" className="input" />
      </label>
      <label className="col-span-2">
        <span className="label">Google Maps link</span>
        <input name="mapUrl" defaultValue={x?.mapUrl} placeholder="https://maps.app.goo.gl/..." className="input" />
      </label>
      <label>
        <span className="label">Order</span>
        <input name="sortOrder" type="number" defaultValue={x?.sortOrder ?? 0} className="input" />
      </label>
      <label className="flex items-center gap-2 self-end pb-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={x?.active ?? true} className="accent-[#5A1A2B]" /> Show on site
      </label>
    </div>
  );
}
