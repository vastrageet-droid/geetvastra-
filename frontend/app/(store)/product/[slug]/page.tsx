import { BadgeCheck, Banknote, RotateCcw, Ruler, Scissors } from "lucide-react";
import { Countdown } from "@/components/store/announce";
import { saleFor } from "@/lib/sales";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox, Gallery, PageTracker, ProductCard, ReviewForm, ShareButton, Stars, WishlistButton } from "@/components/store/ui";
import { getUser } from "@/lib/auth";
import { inr, KIND_LABEL } from "@/lib/data";
import { Wall } from "@/components/wall";
import { HelpfulButton, NotifyMe, RecentlyViewed } from "@/components/store/extras";
import { prettyPhone } from "@/lib/otp";
import { getProduct, getSettings, wishlistIds } from "@/lib/store";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const d = await getProduct(slug);
  if (!d) return {};
  return { title: `${d.product.name} — GeetVastra`, description: `${d.product.line}. ${d.product.description.slice(0, 140)}`, openGraph: { images: d.product.images.slice(0, 1) } };
}

export default async function ProductPage({ params }: P) {
  const { slug } = await params;
  const [d, user, settings] = await Promise.all([getProduct(slug), getUser(), getSettings()]);
  const sale = d ? await saleFor(d.product.id) : null;
  if (!d) notFound();
  const { product: p, reviews, rating, related } = d;
  const wished = new Set(await wishlistIds(user?.id));
  const off = p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: p.slug,
    brand: { "@type": "Brand", name: "GeetVastra" },
    category: p.category?.name,
    ...(p.images[0] ? { image: p.images } : {}),
    offers: { "@type": "Offer", priceCurrency: "INR", price: p.price, availability: p.madeToOrder ? "https://schema.org/PreOrder" : p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
    ...(p.fabric ? { material: p.fabric } : {}),
    ...(p.sizes.length ? { size: p.sizes } : {}),
    ...(reviews.length ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: reviews.length } } : {}),
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageTracker productSlug={p.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-sm text-soft">
        <Link href="/" className="hover:text-ink">Home</Link> / <Link href="/shop" className="hover:text-ink">Shop</Link>
        {p.category && (
          <>
            {" "}/ <Link href={`/category/${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link>
          </>
        )}{" "}
        / <span className="text-ink">{p.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-[1.15fr_1fr] md:gap-16">
        <Gallery p={p} />
        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-[2rem] md:text-[2.75rem]">{p.name}</h1>
            <WishlistButton productId={p.id} initial={wished.has(p.id)} className="-mr-2.5 shrink-0" />
          </div>
          <p className="mt-2 text-soft">{p.line}</p>
          {p.pieces && <p className="mt-1 text-soft">Set includes: {p.pieces}</p>}
          {reviews.length > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm">
              <Stars value={rating} /> <b>{rating.toFixed(1)}</b> <span className="text-soft">({reviews.length} review{reviews.length > 1 ? "s" : ""})</span>
            </a>
          )}
          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-2xl font-medium">{inr(p.price)}</span>
            {off > 0 && (
              <>
                <span className="text-lg text-soft line-through">{inr(p.mrp!)}</span>
                <span className="text-wine">{off}% off</span>
              </>
            )}
          </div>
          {sale && (
            <p className="mt-2 inline-flex items-center gap-2 bg-wine px-3 py-1 text-xs font-semibold text-white" data-testid="sale-note">
              {sale.name} · <Countdown to={sale.endsAt.toISOString()} />
            </p>
          )}
          <p className="mt-1 text-sm text-soft">Inclusive of all taxes. Free shipping above {inr(settings.shipping.freeAbove)}</p>

          <div className="mt-6">
            <BuyBox p={p} />
          </div>
          {!p.madeToOrder && p.stock === 0 && (
            <div className="mt-4">
              <NotifyMe productId={p.id} contact={user?.phone ? prettyPhone(user.phone) : user?.email} />
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
              {p.customSize && <span className="inline-flex items-center gap-1"><Scissors size={13} aria-hidden /> Free custom fit</span>}
              {settings.returns.enabled && <span className="inline-flex items-center gap-1"><RotateCcw size={13} aria-hidden /> {settings.returns.days}-day easy returns</span>}
              {settings.shipping.codEnabled && <span className="inline-flex items-center gap-1"><Banknote size={13} aria-hidden /> COD available</span>}
            </div>
            <ShareButton title={p.name} />
          </div>

          {p.modelInfo && <p className="mt-4 flex items-center gap-1.5 text-sm text-soft"><Ruler size={13} aria-hidden /> {p.modelInfo}</p>}
          <details open className="mt-8 border-t border-line py-5">
            <summary className="cursor-pointer font-semibold">Description</summary>
            <p className="mt-3 text-sm leading-relaxed text-soft">{p.description}</p>
          </details>
          <details className="border-t border-line py-5">
            <summary className="cursor-pointer font-semibold">Details & care</summary>
            <dl className="mt-3 grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-soft">Fabric</dt>
              <dd>{p.fabric}</dd>
              {p.work && (
                <>
                  <dt className="text-soft">Work</dt>
                  <dd>{p.work}</dd>
                </>
              )}
              {p.pieces && (
                <>
                  <dt className="text-soft">In the set</dt>
                  <dd>{p.pieces}</dd>
                </>
              )}
              <dt className="text-soft">Occasion</dt>
              <dd>{p.occasion}</dd>
              <dt className="text-soft">Dispatch</dt>
              <dd>{p.madeToOrder ? `Made to order, ${p.dispatchDays} working days` : "Ready to ship, 1–2 days"}</dd>
              <dt className="text-soft">Care</dt>
              <dd>{p.care}</dd>
              <dt className="text-soft">SKU</dt>
              <dd className="font-mono text-xs">{p.slug.toUpperCase()}</dd>
            </dl>
          </details>
          <details className="border-t border-line py-5">
            <summary className="cursor-pointer font-semibold">Shipping, returns & alterations</summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-soft">
              <li>Free shipping above {inr(settings.shipping.freeAbove)}. Delivery in 3–5 days after dispatch.</li>
              {settings.returns.enabled && <li>Standard sizes: return or exchange within {settings.returns.days} days of delivery.</li>}
              {p.customSize && <li>Custom-fit pieces aren&apos;t returnable, but we alter them free if the fit is off.</li>}
              <li>
                Need help with size or styling?{" "}
                <Link href="/appointments" className="font-semibold text-wine hover:underline">
                  Book a free video call
                </Link>
                .
              </li>
            </ul>
          </details>
        </div>
      </div>

      <Wall image="/images/people/w-yellow.webp" className="-mx-5 mt-20 md:-mx-10 md:min-h-[440px] min-[1480px]:mx-0">
        <h2 className="text-[2.2rem] md:text-[3rem]">Not sure about the size or colour?</h2>
        <p className="mt-3 max-w-sm">Talk to a stylist on a free video call. We measure with you and note every change before stitching starts.</p>
        <Link href="/appointments" className="btn-pink mt-6">
          Book a free video call
        </Link>
      </Wall>

      <section id="reviews" className="mt-20 grid gap-10 md:grid-cols-[300px_1fr]">
        <div>
          <h2 className="text-2xl">Reviews</h2>
          <div className="mt-3 flex items-center gap-3">
            <span className="text-5xl font-medium">{reviews.length ? rating.toFixed(1) : "—"}</span>
            <div>
              <Stars value={rating} size={18} />
              <p className="text-xs text-soft">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            {dist.map((x) => (
              <div key={x.n} className="flex items-center gap-2 text-xs">
                <span className="w-3">{x.n}</span>
                <div className="h-1.5 flex-1 bg-mist">
                  <div className="h-full bg-wine" style={{ width: `${reviews.length ? (x.c / reviews.length) * 100 : 0}%` }} />
                </div>
                <span className="w-5 text-right text-soft">{x.c}</span>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <ReviewForm productId={p.id} loggedIn={!!user} />
          </div>
        </div>
        <ul className="space-y-4">
          {reviews.length === 0 && <li className="text-sm text-soft">No reviews yet. Be the first to tell us how it fits.</li>}
          {reviews.map((r) => (
            <li key={r.id} className="border border-line p-5">
              <div className="flex items-center justify-between">
                <Stars value={r.rating} />
                <span className="text-xs text-soft">{r.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}</span>
              </div>
              {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
              <p className="mt-1 text-sm text-soft">{r.body}</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-soft">
                  {r.name}
                  {r.verified && <span className="ml-1.5 bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#065F46]"><BadgeCheck size={12} className="inline-block -mt-0.5" aria-hidden /> Verified buyer</span>}
                </p>
                <HelpfulButton id={r.id} count={r.helpful} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <RecentlyViewed current={p.slug} wished={[...wished]} />

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-2xl">
            You may also love
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-5 md:grid-cols-4">
            {related.map((r, i) => (
              <ProductCard key={r.id} p={r} wished={wished.has(r.id)} i={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
