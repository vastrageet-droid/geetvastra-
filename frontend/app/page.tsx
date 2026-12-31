import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Carousel, ColourRail, Hero, Lookbook, Occasions, People, Press, Reviews, Steps, Styles, Visit } from "@/components/home";
import { AnnouncementBar } from "@/components/store/announce";
import { WhatsAppButton } from "@/components/store/extras";
import { MegaNav } from "@/components/store/mega-nav";
import { PageTracker } from "@/components/store/ui";
import { getAnnouncement } from "@/lib/announce";
import { getUser } from "@/lib/auth";
import { getHomeConfig, getHomeData } from "@/lib/home";
import type { HomeData, SectionKey } from "@/lib/home-types";
import { getMenu } from "@/lib/menu";
import { getSettings, wishlistIds } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomeConfig();
  return { title: seo.title || undefined, description: seo.description || undefined, alternates: { canonical: "/" }, openGraph: { title: seo.title, description: seo.description } };
}

/** Every section's content comes from Admin → Homepage (settings.key = "home"). A section with nothing in it is left out. */
function section(k: SectionKey, h: HomeData, wished: number[]) {
  switch (k) {
    case "hero":
      return <Hero data={h.hero} />;
    case "styles":
      return h.styles.items.length > 0 && <Styles data={h.styles} />;
    case "pick":
      return h.pick.items.length > 0 && <Carousel data={h.pick} items={h.pick.items} href="/shop" cta="Shop all suits" wished={wished} />;
    case "rack":
      return h.rack.items.length > 0 && <ColourRail data={h.rack} />;
    case "lookbook":
      return h.lookbook.items.length > 0 && <Lookbook data={h.lookbook} />;
    case "muses":
      return h.muses.items.length > 0 && <Carousel data={h.muses} items={h.muses.items} href="/shop?sort=new" cta="See everything new" wished={wished} />;
    case "occasions":
      return h.occasions.items.length > 0 && <Occasions data={h.occasions} />;
    case "bridal":
      return h.bridal.items.length > 0 && <Carousel data={h.bridal} items={h.bridal.items} href="/category/shaadi-edit" cta={h.bridal.cta || "See the full edit"} wished={wished} />;
    case "spotlight":
      return h.spotlight.items.length > 0 && <Steps data={h.spotlight} />;
    case "celebs":
      return h.celebs.items.length > 0 && <People data={h.celebs} items={h.celebs.items.map((x) => ({ ...x, note: x.caption }))} />;
    case "testimonials":
      return h.testimonials.items.length > 0 && <Reviews data={h.testimonials} />;
    case "brides":
      return h.brides.items.length > 0 && <People data={h.brides} items={h.brides.items.map((x) => ({ ...x, name: [x.name, x.city].filter(Boolean).join(", "), note: x.story }))} />;
    case "press":
      return h.press.items.length > 0 && <Press data={h.press} />;
    case "visit":
      return <Visit data={h.visit} />;
  }
}

export default async function Home() {
  const [u, h, settings, cfg, menu] = await Promise.all([getUser(), getHomeData(), getSettings(), getHomeConfig(), getMenu()]);
  const [ann, wished] = await Promise.all([getAnnouncement(cfg), wishlistIds(u?.id)]);
  return (
    <>
      <PageTracker />
      <AnnouncementBar a={ann} />
      <MegaNav user={u ? { name: u.name, role: u.role } : null} menu={menu} over={h.order[0] === "hero"} />
      <main className="pb-24 md:pb-36">
        {h.order.map((k, i) => {
          const el = section(k, h, wished);
          return (
            el && (
              <div key={k} className={i ? "mt-24 md:mt-36" : ""}>
                {el}
              </div>
            )
          );
        })}
      </main>
      <Footer data={h.footer} />
      {settings.support.whatsapp && <WhatsAppButton number={settings.support.whatsapp} />}
    </>
  );
}
