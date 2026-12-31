"use client";

import { uploadFile } from "@/lib/upload";
import { ArrowDown, ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useTransition } from "react";
import { resetHomeBlock, saveHomeBlock } from "@/app/actions/admin";
import type { FormState } from "@/app/actions/auth";
import { SECTION_LABELS, type HomeConfig, type SectionKey } from "@/lib/home-types";
import { Msg } from "./ui";

export type PickProduct = { slug: string; name: string; kind: string; status: string; color: string; price: number };
type Block = keyof HomeConfig;

/* ------------------------------------------------------------------ */
/* Small field primitives                                               */
/* ------------------------------------------------------------------ */
function Text({ label, value, onChange, wide, area, placeholder }: { label: string; value: string; onChange: (v: string) => void; wide?: boolean; area?: boolean; placeholder?: string }) {
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      <span className="label">{label}</span>
      {area ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} placeholder={placeholder} className="input" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input" />
      )}
    </label>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label !mb-0">{label}</span>
      <span className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-9 w-10 cursor-pointer rounded-lg" />
        <span className="font-mono text-[11px] text-[#6E5C57]">{value}</span>
      </span>
    </label>
  );
}

function Media({ label, value, onChange, video }: { label: string; value: string; onChange: (v: string) => void; video?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function upload(f?: File) {
    if (!f) return;
    setBusy(true);
    setErr("");
    const { url, error } = await uploadFile(f);
    setBusy(false);
    if (url) onChange(url);
    else setErr(error ?? "Upload failed");
  }
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-2">
        {value ? (
          video ? (
            <video src={value} muted preload="metadata" className="h-12 w-20 rounded-lg bg-black object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" loading="lazy" className="h-12 w-10 rounded-lg object-cover ring-1 ring-black/10" />
          )
        ) : (
          <span className="grid h-12 w-10 place-items-center rounded-lg bg-[#F2EBE0] text-[10px] text-[#A2918B]">none</span>
        )}
        <label className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-black/10 hover:bg-black/5">
          <input type="file" className="hidden" accept={video ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/avif"} onChange={(e) => upload(e.target.files?.[0])} />
          {busy ? "Uploading…" : value ? "Replace" : "Upload"}
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="text-xs font-semibold text-[#B91C1C]">
            Remove
          </button>
        )}
      </div>
      {err && <p className="mt-1 text-xs text-[#B91C1C]">{err}</p>}
    </div>
  );
}

function ProductSelect({ value, onChange, products, kinds }: { value: string; onChange: (v: string) => void; products: PickProduct[]; kinds?: string[] }) {
  const list = kinds ? products.filter((p) => kinds.includes(p.kind) || p.slug === value) : products;
  const cur = products.find((p) => p.slug === value);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2">
        <span className="h-6 w-6 shrink-0 rounded-md ring-1 ring-black/10" style={{ background: cur?.color ?? "#eee" }} />
        <select value={value} onChange={(e) => onChange(e.target.value)} className="input !py-1.5 text-sm">
          {!cur && <option value={value}>{value ? `Missing: ${value}` : "Choose a product…"}</option>}
          {list.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name} — ₹{p.price.toLocaleString("en-IN")}
              {p.status === "draft" ? " (draft)" : ""}
            </option>
          ))}
        </select>
      </div>
      {cur?.status === "draft" && <p className="mt-1 text-[11px] text-[#B45309]">Draft product — hidden on the homepage until published.</p>}
      {!cur && value && <p className="mt-1 text-[11px] text-[#B91C1C]">This product no longer exists.</p>}
    </div>
  );
}

/** Optional product link ("none" allowed). */
function OptionalProduct({ value, onChange, products }: { value: string; onChange: (v: string) => void; products: PickProduct[] }) {
  return (
    <label className="min-w-[200px] flex-1">
      <span className="label">Linked product (optional)</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input !py-1.5 text-sm">
        <option value="">None</option>
        {products.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Ordered list of rows with move / remove / add. */
function Rows<T>({ items, onChange, make, render, max, min = 0, noun }: { items: T[]; onChange: (v: T[]) => void; make: () => T; render: (it: T, set: (v: T) => void, i: number) => React.ReactNode; max: number; min?: number; noun: string }) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-3 rounded-2xl bg-[#FBF8F2] p-3 ring-1 ring-black/5">
          <div className="flex flex-col items-center gap-1 pt-1 text-xs">
            <span className="font-bold text-[#A2918B]">{i + 1}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-1 hover:bg-black/5 disabled:opacity-25" aria-label="Move up"><ChevronUp size={14} aria-hidden /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="rounded px-1 hover:bg-black/5 disabled:opacity-25" aria-label="Move down"><ChevronDown size={14} aria-hidden /></button>
          </div>
          <div className="min-w-0 flex-1">{render(it, (v) => onChange(items.map((x, k) => (k === i ? v : x))), i)}</div>
          <button type="button" onClick={() => onChange(items.filter((_, k) => k !== i))} disabled={items.length <= min} className="self-start text-lg text-[#B91C1C] disabled:opacity-25" aria-label={"Remove " + noun}>
            ×
          </button>
        </div>
      ))}
      {items.length < max && (
        <button type="button" onClick={() => onChange([...items, make()])} className="w-full rounded-2xl border-2 border-dashed border-black/10 py-2.5 text-sm font-semibold text-[#5A1A2B] hover:border-[#5A1A2B]/40">
          + Add {noun}
        </button>
      )}
      <p className="text-[11px] text-[#A2918B]">
        {items.length} / {max}
        {min ? ` · at least ${min}` : ""}
      </p>
    </div>
  );
}

type H = { eyebrow: string; pre: string; word: string; sub: string };
function HeadingFields<T extends H>({ v, set }: { v: T; set: (v: T) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Text label="Heading" value={[v.pre, v.word].filter(Boolean).join(" ")} onChange={(x) => set({ ...v, pre: x, word: "" })} wide />
      <Text label="Sub-heading" value={v.sub} onChange={(x) => set({ ...v, sub: x })} wide area />
    </div>
  );
}

function LinkFields({ v, set }: { v: { label: string; href: string }; set: (v: { label: string; href: string }) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <input value={v.label} onChange={(e) => set({ ...v, label: e.target.value })} placeholder="Label" aria-label="Link label" className="input !w-44 !py-1.5" />
      <input value={v.href} onChange={(e) => set({ ...v, href: e.target.value })} placeholder="/page, #section or https://…" aria-label="Link address" className="input !w-64 !py-1.5" />
    </div>
  );
}

/** Product rows shared by the carousels and the rail. */
function PickRows({ noun, max, items, onChange, products }: { noun: string; max: number; items: { key: string; slug: string; image: string }[]; onChange: (v: { key: string; slug: string; image: string }[]) => void; products: PickProduct[] }) {
  return (
    <Rows
      noun={noun}
      items={items}
      min={1}
      max={max}
      onChange={onChange}
      make={() => ({ key: key(), slug: products[0]?.slug ?? "", image: "" })}
      render={(it, s) => (
        <div className="flex flex-wrap items-end gap-3">
          <ProductSelect value={it.slug} onChange={(slug) => s({ ...it, slug })} products={products} />
          <Media label="Different photo (blank = product photo)" value={it.image} onChange={(image) => s({ ...it, image })} />
        </div>
      )}
    />
  );
}

const key = () => Math.random().toString(36).slice(2, 8);

/* ------------------------------------------------------------------ */
/* One collapsible card per block, each with its own Save               */
/* ------------------------------------------------------------------ */
function Card<B extends Block>({ block, title, hint, initial, render, defaultOpen }: { block: B; title: string; hint?: string; initial: HomeConfig[B]; render: (v: HomeConfig[B], set: (v: HomeConfig[B]) => void) => React.ReactNode; defaultOpen?: boolean }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [msg, setMsg] = useState<FormState>(undefined);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== saved;
  return (
    <details open={defaultOpen} className="card !p-0" id={"block-" + block}>
      <summary className="flex cursor-pointer items-center gap-3 p-5">
        <span className="flex-1">
          <span className="font-bold">{title}</span>
          {hint && <span className="ml-2 text-xs text-[#A2918B]">{hint}</span>}
        </span>
        {dirty && <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E]">Unsaved</span>}
        <span className="text-xs font-semibold text-[#5A1A2B]">Edit</span>
      </summary>
      <div className="space-y-5 border-t border-black/5 p-5">
        {render(v, setV)}
        <Msg s={msg} />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pending || !dirty}
            onClick={() =>
              start(async () => {
                const r = await saveHomeBlock(block, v);
                setMsg(r);
                if (r?.ok) setSaved(JSON.stringify(v));
              })
            }
            className="btn-pink disabled:opacity-40"
          >
            {pending ? "Saving…" : "Save & publish"} <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
          </button>
          {dirty && (
            <button type="button" onClick={() => setV(JSON.parse(saved))} className="text-sm font-semibold text-[#6E5C57]">
              Discard changes
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!confirm("Restore this section to the original GeetVastra content?")) return;
              start(async () => {
                const r = await resetHomeBlock(block);
                setMsg(r);
                if (r?.ok) location.reload();
              });
            }}
            className="ml-auto text-xs font-semibold text-[#6E5C57] hover:text-[#B91C1C]"
          >
            Reset to original
          </button>
        </div>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* The editor                                                           */
/* ------------------------------------------------------------------ */
export function HomeEditor({ config, products }: { config: HomeConfig; products: PickProduct[] }) {
  const P = products;

  return (
    <div className="space-y-4">
      <Card
        block="layout"
        title="Section order & visibility"
        hint="drag order with the arrows · untick to hide"
        initial={config.layout}
        defaultOpen
        render={(v, set) => (
          <div className="space-y-2">
            {v.map((s, i) => (
              <div key={s.key} className="flex items-center gap-3 rounded-xl bg-[#FBF8F2] px-3 py-2 ring-1 ring-black/5">
                <span className="w-5 text-xs font-bold text-[#A2918B]">{i + 1}</span>
                <label className="flex flex-1 items-center gap-2 text-sm">
                  <input type="checkbox" checked={s.enabled} onChange={() => set(v.map((x) => (x.key === s.key ? { ...x, enabled: !x.enabled } : x)))} className="accent-[#5A1A2B]" />
                  <span className={s.enabled ? "font-medium" : "text-[#A2918B] line-through"}>{SECTION_LABELS[s.key as SectionKey]}</span>
                </label>
                <a href={"#block-" + s.key} className="text-xs text-[#6E5C57] hover:text-[#5A1A2B]">
                  content <ArrowDown size={12} className="inline-block -mt-0.5" aria-hidden />
                </a>
                <button type="button" disabled={i === 0} onClick={() => set(v.map((x, k) => (k === i - 1 ? v[i] : k === i ? v[i - 1] : x)))} className="rounded px-1.5 hover:bg-black/5 disabled:opacity-25" aria-label="Move up"><ChevronUp size={14} aria-hidden /></button>
                <button type="button" disabled={i === v.length - 1} onClick={() => set(v.map((x, k) => (k === i + 1 ? v[i] : k === i ? v[i + 1] : x)))} className="rounded px-1.5 hover:bg-black/5 disabled:opacity-25" aria-label="Move down"><ChevronDown size={14} aria-hidden /></button>
              </div>
            ))}
          </div>
        )}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          block="announcement"
          title="Announcement bar"
          hint="top of every page · a live sale replaces it"
          initial={config.announcement}
          render={(v, set) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={v.enabled} onChange={() => set({ ...v, enabled: !v.enabled })} className="accent-[#5A1A2B]" /> Show the bar
              </label>
              <Text label="Messages (put | between them; they run across the bar)" value={v.text} onChange={(text) => set({ ...v, text })} wide />
              <Text label="Link (optional)" value={v.href} onChange={(href) => set({ ...v, href })} placeholder="/shop" />
              <Color label="Background" value={v.bg} onChange={(bg) => set({ ...v, bg })} />
            </div>
          )}
        />
        <Card
          block="seo"
          title="Homepage SEO"
          hint="Google title & description"
          initial={config.seo}
          render={(v, set) => (
            <div className="grid gap-3">
              <Text label={`Title (${v.title.length}/70)`} value={v.title} onChange={(title) => set({ ...v, title: title.slice(0, 70) })} />
              <Text label={`Description (${v.description.length}/170)`} value={v.description} onChange={(description) => set({ ...v, description: description.slice(0, 170) })} area />
            </div>
          )}
        />
      </div>

      <Card
        block="nav"
        title="Store menu"
        hint="links next to Shop in the header, the first 4 show on desktop"
        initial={config.nav}
        render={(v, set) => <Rows noun="link" items={v.links} min={1} max={12} make={() => ({ label: "New link", href: "/shop" })} onChange={(links) => set({ links })} render={(it, s) => <LinkFields v={it} set={s} />} />}
      />

      <Card
        block="hero"
        title={SECTION_LABELS.hero}
        initial={config.hero}
        render={(v, set) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Text label="Headline" value={v.title} onChange={(title) => set({ ...v, title })} wide />
            <Text label="Line under it" value={v.sub} onChange={(sub) => set({ ...v, sub })} wide />
            <Text label="Main button label" value={v.cta1Label} onChange={(x) => set({ ...v, cta1Label: x })} />
            <Text label="Main button link" value={v.cta1Href} onChange={(x) => set({ ...v, cta1Href: x })} placeholder="/shop" />
            <Text label="Second button label (blank hides it)" value={v.cta2Label} onChange={(x) => set({ ...v, cta2Label: x })} />
            <Text label="Second button link" value={v.cta2Href} onChange={(x) => set({ ...v, cta2Href: x })} />
            <div className="sm:col-span-2">
              <Media label="Photo to show instead of the showroom film (blank = film)" value={v.image} onChange={(x) => set({ ...v, image: x })} />
            </div>
          </div>
        )}
      />

      <Card
        block="styles"
        title={SECTION_LABELS.styles}
        hint="tiles come from your categories"
        initial={config.styles}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
          </>
        )}
      />

      <Card
        block="pick"
        title={SECTION_LABELS.pick}
        hint="products to show first"
        initial={config.pick}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <PickRows noun="suit" max={16} items={v.items} onChange={(items) => set({ ...v, items })} products={P} />
          </>
        )}
      />

      <Card
        block="lookbook"
        title={SECTION_LABELS.lookbook}
        hint="hidden while empty, 3 photos work best"
        initial={config.lookbook}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Rows
              noun="look"
              items={v.items}
              max={8}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), image: "", title: "", caption: "", slug: "" })}
              render={(it, s) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Title" value={it.title} onChange={(title) => s({ ...it, title })} />
                  <Text label="Caption" value={it.caption} onChange={(caption) => s({ ...it, caption })} placeholder="Mul cotton kurta, zari dupatta" />
                  <Media label="Model photo (portrait 4:5, required)" value={it.image} onChange={(image) => s({ ...it, image })} />
                  <OptionalProduct value={it.slug} onChange={(slug) => s({ ...it, slug })} products={P} />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="rack"
        title={SECTION_LABELS.rack}
        hint="the first 14 hang on the rail"
        initial={config.rack}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <PickRows noun="suit" max={40} items={v.items} onChange={(items) => set({ ...v, items })} products={P} />
          </>
        )}
      />

      <Card
        block="muses"
        title={SECTION_LABELS.muses}
        hint="your latest pieces"
        initial={config.muses}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <PickRows noun="suit" max={16} items={v.items} onChange={(items) => set({ ...v, items })} products={P} />
          </>
        )}
      />

      <Card
        block="occasions"
        title={SECTION_LABELS.occasions}
        hint="links come from the occasion set on each product"
        initial={config.occasions}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
          </>
        )}
      />

      <Card
        block="spotlight"
        title={SECTION_LABELS.spotlight}
        hint="hidden while empty, 3 steps work best"
        initial={config.spotlight}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Rows
              noun="step"
              items={v.items}
              max={5}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), title: "", text: "" })}
              render={(it, s) => (
                <div className="grid gap-3">
                  <Text label="Title" value={it.title} onChange={(title) => s({ ...it, title })} />
                  <Text label="Text" value={it.text} onChange={(text) => s({ ...it, text })} area />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="visit"
        title={SECTION_LABELS.visit}
        hint="stores come from Admin → Stores"
        initial={config.visit}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Media label="Showroom photo" value={v.image} onChange={(image) => set({ ...v, image })} />
          </>
        )}
      />

      <Card
        block="bridal"
        title={SECTION_LABELS.bridal}
        hint="links to the Shaadi edit category"
        initial={config.bridal}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Text label="Link label" value={v.cta} onChange={(cta) => set({ ...v, cta })} />
            <PickRows noun="wedding suit" max={12} items={v.items} onChange={(items) => set({ ...v, items })} products={P} />
          </>
        )}
      />

      <Card
        block="brides"
        title={SECTION_LABELS.brides}
        hint="hidden while empty · only post photos brides have agreed to share"
        initial={config.brides}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Rows
              noun="bride"
              items={v.items}
              max={12}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), name: "", city: "", image: "", slug: "", story: "" })}
              render={(it, s) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Bride's name" value={it.name} onChange={(name) => s({ ...it, name })} />
                  <Text label="City" value={it.city} onChange={(city) => s({ ...it, city })} />
                  <Text label="Her story (short)" value={it.story} onChange={(story) => s({ ...it, story })} wide area />
                  <Media label="Photo (required)" value={it.image} onChange={(image) => s({ ...it, image })} />
                  <OptionalProduct value={it.slug} onChange={(slug) => s({ ...it, slug })} products={P} />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="celebs"
        title={SECTION_LABELS.celebs}
        hint="hidden while empty · use only photos you have the rights and permission to use"
        initial={config.celebs}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Rows
              noun="look"
              items={v.items}
              max={12}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), name: "", image: "", slug: "", caption: "" })}
              render={(it, s) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Name" value={it.name} onChange={(name) => s({ ...it, name })} />
                  <Text label="Caption" value={it.caption} onChange={(caption) => s({ ...it, caption })} placeholder="at the Filmfare red carpet" />
                  <Media label="Photo (required)" value={it.image} onChange={(image) => s({ ...it, image })} />
                  <OptionalProduct value={it.slug} onChange={(slug) => s({ ...it, slug })} products={P} />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="testimonials"
        title={SECTION_LABELS.testimonials}
        hint="approved reviews fill the section automatically"
        initial={config.testimonials}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={v.fromReviews} onChange={() => set({ ...v, fromReviews: !v.fromReviews })} className="accent-[#5A1A2B]" /> Fill with the best approved 4–5★ reviews
            </label>
            <p className="text-xs text-[#6E5C57]">Quotes added below are shown first. Add only real customer words, with their permission.</p>
            <Rows
              noun="quote"
              items={v.items}
              max={12}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), name: "", city: "", quote: "", rating: 5, image: "" })}
              render={(it, s) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Customer name" value={it.name} onChange={(name) => s({ ...it, name })} />
                  <Text label="City" value={it.city} onChange={(city) => s({ ...it, city })} />
                  <Text label="Quote" value={it.quote} onChange={(quote) => s({ ...it, quote })} wide area />
                  <label>
                    <span className="label">Rating</span>
                    <select value={it.rating} onChange={(e) => s({ ...it, rating: Number(e.target.value) })} className="input">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} stars
                        </option>
                      ))}
                    </select>
                  </label>
                  <Media label="Photo (optional)" value={it.image} onChange={(image) => s({ ...it, image })} />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="press"
        title={SECTION_LABELS.press}
        hint="hidden while empty · list only real coverage"
        initial={config.press}
        render={(v, set) => (
          <>
            <HeadingFields v={v} set={set} />
            <Rows
              noun="publication"
              items={v.items}
              max={12}
              onChange={(items) => set({ ...v, items })}
              make={() => ({ key: key(), name: "", logo: "", quote: "", href: "" })}
              render={(it, s) => (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Publication" value={it.name} onChange={(name) => s({ ...it, name })} />
                  <Text label="Article link (https://)" value={it.href} onChange={(href) => s({ ...it, href })} />
                  <Text label="Pull quote (optional)" value={it.quote} onChange={(quote) => s({ ...it, quote })} wide />
                  <Media label="Logo (optional)" value={it.logo} onChange={(logo) => s({ ...it, logo })} />
                </div>
              )}
            />
          </>
        )}
      />

      <Card
        block="footer"
        title="Footer"
        hint="shown at the bottom of every store page"
        initial={config.footer}
        render={(v, set) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Headline, first line" value={v.line1} onChange={(line1) => set({ ...v, line1 })} />
              <Text label="Brand name (shows the logo when filled)" value={v.brand} onChange={(brand) => set({ ...v, brand })} />
              <Text label="Headline, second line" value={v.line2} onChange={(line2) => set({ ...v, line2 })} />
              <Text label="Highlighted word (gold)" value={v.highlight} onChange={(highlight) => set({ ...v, highlight })} />
              <Text label="Copyright line ({year} becomes the current year)" value={v.copyright} onChange={(copyright) => set({ ...v, copyright })} wide />
            </div>
            <div>
              <p className="label">Link columns</p>
              <Rows
                noun="column"
                items={v.columns}
                max={6}
                make={() => ({ heading: "New column", links: [{ label: "New link", href: "/" }] })}
                onChange={(columns) => set({ ...v, columns })}
                render={(c, s) => (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="label">Column heading</span>
                      <input value={c.heading} onChange={(e) => s({ ...c, heading: e.target.value })} className="input !w-56 !py-1.5" />
                    </label>
                    <Rows noun="link" items={c.links} max={10} make={() => ({ label: "New link", href: "/" })} onChange={(links) => s({ ...c, links })} render={(l, sl) => <LinkFields v={l} set={sl} />} />
                  </div>
                )}
              />
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={v.newsletter.enabled} onChange={() => set({ ...v, newsletter: { ...v.newsletter, enabled: !v.newsletter.enabled } })} className="accent-[#5A1A2B]" /> Show the newsletter sign-up
              </label>
              {v.newsletter.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Text label="Newsletter heading" value={v.newsletter.title} onChange={(title) => set({ ...v, newsletter: { ...v.newsletter, title } })} />
                  <Text label="Newsletter text" value={v.newsletter.text} onChange={(text) => set({ ...v, newsletter: { ...v.newsletter, text } })} />
                </div>
              )}
            </div>
            <div>
              <p className="label">Social links (shown beside the copyright, e.g. Instagram → https://instagram.com/…)</p>
              <Rows noun="social link" items={v.social} max={8} make={() => ({ label: "Instagram", href: "https://instagram.com/" })} onChange={(social) => set({ ...v, social })} render={(l, sl) => <LinkFields v={l} set={sl} />} />
            </div>
          </>
        )}
      />
    </div>
  );
}
