"use client";

import { useActionState, useState } from "react";
import { bulkProducts } from "@/app/actions/admin";
import { Msg } from "./ui";

/** Bulk-action bar; row checkboxes join it with form="bulk-form". */
export function BulkBar({ categories }: { categories: { id: number; name: string }[] }) {
  const [s, run, pending] = useActionState(bulkProducts, undefined);
  const [action, setAction] = useState("");
  return (
    <form
      id="bulk-form"
      action={run}
      onSubmit={(e) => {
        if (action === "delete" && !confirm("Delete the selected products? Past orders keep their line items.")) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 text-sm ring-1 ring-black/5"
      data-testid="bulk-bar"
    >
      <span className="text-xs font-semibold text-[#6E5C57]">With selected:</span>
      <select name="action" value={action} onChange={(e) => setAction(e.target.value)} className="input !w-auto !py-1.5 text-sm">
        <option value="">Choose…</option>
        <option value="publish">Publish</option>
        <option value="draft">Unpublish (draft)</option>
        <option value="feature">Mark featured</option>
        <option value="unfeature">Remove featured</option>
        <option value="category">Move to category</option>
        <option value="price">Change price by %</option>
        <option value="delete">Delete</option>
      </select>
      {action === "category" && (
        <select name="categoryId" className="input !w-auto !py-1.5 text-sm">
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {action === "price" && <input name="percent" type="number" placeholder="e.g. 10 or -15" className="input !w-32 !py-1.5 text-sm" />}
      <button disabled={pending || !action} className="rounded-full bg-[#2B1018] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
        {pending ? "Working…" : "Apply"}
      </button>
      <label className="ml-auto flex items-center gap-1.5 text-xs text-[#6E5C57]">
        <input
          type="checkbox"
          onChange={(e) => document.querySelectorAll<HTMLInputElement>('input[form="bulk-form"][name="ids"]').forEach((c) => (c.checked = e.target.checked))}
          className="accent-[#5A1A2B]"
        />
        Select page
      </label>
      {s && (
        <div className="w-full">
          <Msg s={s} />
        </div>
      )}
    </form>
  );
}
