import { desc, ne } from "drizzle-orm";
import { removeStaff, saveStaff } from "@/app/actions/admin";
import { PageTitle, dt } from "@/components/admin/table";
import { ActionButton, ActionForm } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { getDb, schema as s } from "@/lib/db";
import { GRANTABLE } from "@/lib/permissions";

export default async function Page() {
  const me = await requireStaff("staff");
  const staff = await (await getDb()).select().from(s.users).where(ne(s.users.role, "customer")).orderBy(desc(s.users.role), desc(s.users.createdAt));
  return (
    <div>
      <PageTitle count={staff.length}>Staff & roles</PageTitle>
      <p className="-mt-3 mb-6 max-w-2xl text-sm text-[#6E5C57]">
        Admins can do everything. Sub-admins only see the sections you tick below. Store settings, staff and the activity log are always admin-only.
      </p>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {staff.map((u) => (
            <div key={u.id} className="card !p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#F5ECE8] font-bold text-[#5A1A2B]">{u.name[0]}</span>
                <div className="flex-1">
                  <p className="font-semibold">
                    {u.name} {u.id === me.id && <span className="text-xs text-[#A2918B]">(you)</span>}
                  </p>
                  <p className="text-xs text-[#6E5C57]">
                    {u.email ?? u.phone} · last login {dt(u.lastLoginAt)}
                  </p>
                </div>
                <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-bold " + (u.role === "admin" ? "bg-[#2B1018] text-white" : "bg-[#EDE9FE] text-[#5B21B6]")}>{u.role === "admin" ? "Admin" : "Sub-admin"}</span>
              </div>
              {u.id !== me.id && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[#5A1A2B]">Edit access</summary>
                  <ActionForm action={saveStaff} submit="Update access" className="mt-3">
                    <input type="hidden" name="id" value={u.id} />
                    <RoleFields role={u.role} perms={u.permissions} />
                  </ActionForm>
                  <div className="mt-3 text-right">
                    <ActionButton action={removeStaff.bind(null, u.id)} confirm={`Remove staff access for ${u.name}? Their customer account stays.`} className="text-[#B91C1C]">
                      Remove access
                    </ActionButton>
                  </div>
                </details>
              )}
              {u.role === "sub_admin" && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.permissions.map((p) => (
                    <span key={p} className="rounded-full bg-[#F2EBE0] px-2 py-0.5 text-[11px]">
                      {GRANTABLE.find((g) => g.key === p)?.label ?? p}
                    </span>
                  ))}
                  {!u.permissions.length && <span className="text-xs text-[#A2918B]">No sections yet — dashboard only.</span>}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="card h-fit">
          <p className="text-lg font-bold">Add staff member</p>
          <p className="mb-4 mt-1 text-xs text-[#6E5C57]">If the email already has a customer account it is upgraded; name and password are then ignored.</p>
          <ActionForm action={saveStaff} submit="Add staff" resetOnOk>
            <div className="space-y-3">
              <label className="block">
                <span className="label">Email</span>
                <input name="email" type="email" required className="input" />
              </label>
              <label className="block">
                <span className="label">Name</span>
                <input name="name" className="input" />
              </label>
              <label className="block">
                <span className="label">Temporary password (8+)</span>
                <input name="password" type="password" autoComplete="new-password" className="input" />
              </label>
              <RoleFields role="sub_admin" perms={["orders"]} />
            </div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

function RoleFields({ role, perms }: { role: string; perms: string[] }) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="label">Role</span>
        <select name="role" defaultValue={role} className="input">
          <option value="sub_admin">Sub-admin (limited)</option>
          <option value="admin">Admin (full access)</option>
        </select>
      </label>
      <fieldset>
        <legend className="label">Sub-admin can manage</legend>
        <div className="grid grid-cols-2 gap-1.5">
          {GRANTABLE.map((g) => (
            <label key={g.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="perms" value={g.key} defaultChecked={perms.includes(g.key)} className="accent-[#5A1A2B]" />
              {g.label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
