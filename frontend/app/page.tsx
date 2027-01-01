import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Banner, Carousel, ColourRail, Colours, Fabrics, Journal, More, Occasions, People, Press, Reviews, Services, Steps, Styles, Visit } from "@/components/home";
import { Hero } from "@/components/hero";
import { CloseLook, ModelSlider } from "@/components/looks";
import { Rise } from "@/components/reveal";
import { AnnouncementBar } from "@/components/store/announce";
import { WhatsAppButton } from "@/components/store/extras";
import { MegaNav } from "@/components/store/mega-nav";
import { Popup } from "@/components/store/popup";
import { PageTracker } from "@/components/store/ui";
import { getAnnouncement } from "@/lib/announce";
import { getUser } from "@/lib/auth";
import { getHomeConfig, getHomeData } from "@/lib/home";
import type { HomeData, RowKey, SectionKey } from "@/lib/home-types";
import { getMenu } from "@/lib/menu";
import { getSettings, wishlistIds } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomeConfig();
  return { title: seo.title || undefined, description: seo.description || undefined, alternates: { canonical: "/" }, openGraph: { title: seo.title, description: seo.description } };
}

/** The heading that carries a section's button. The opening slider and the banner hold their own buttons. */
const headingOf = (k: SectionKey, h: HomeData) => (k === "hero" || k === "banner" ? null : k in h.rows ? h.rows[k as RowKey] : h[k as Exclude<SectionKey, RowKey | "hero" | "banner">]);

/** Every section's content comes from Admin → Homepage (settings.key = "home"). A section with nothing in it is left out. */
function section(k: SectionKey, h: HomeData, wished: number[]) {
  switch (k) {
    case "hero":
      return <Hero data={h.hero} />;
    case "styles":
      return h.styles.items.length > 0 && <Styles data={h.styles} />;
    case "pick":
    case "bridal":
      return h[k].items.length > 0 && <Carousel data={h[k]} items={h[k].items} wished={wished} />;
    case "best":
    case "arrivals":
    case "shararas":
    case "festive":
    case "velvet":
    case "everyday":
    case "extra1":
    case "extra2":
      return h.rows[k].items.length > 0 && <Carousel data={h.rows[k]} items={h.rows[k].items} wished={wished} />;
    case "banner":
      return h.banner.image && <Banner data={h.banner} />;
    case "colours":
      return h.colours.items.length > 0 && <Colours data={h.colours} />;
    case "services":
      return h.services.items.length > 0 && <Services data={h.services} />;
    case "journal":
      return h.journal.posts.length > 0 && <Journal data={h.journal} />;
    case "models":
      return h.models.items.length > 0 && <ModelSlider data={h.models} />;
    case "rack":
      return h.rack.items.length > 0 && <ColourRail data={h.rack} />;
    case "fabrics":
      return h.fabrics.items.length > 0 && <Fabrics data={h.fabrics} />;
    case "occasions":
      return h.occasions.items.length > 0 && <Occasions data={h.occasions} />;
    case "details":
      return h.details.image && h.details.points.length > 0 && <CloseLook data={h.details} />;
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
      <main className={h.order.at(-1) === "visit" ? "" : "pb-24 md:pb-32"}>
        {h.order.map((k, i) => {
          const el = section(k, h, wished);
          if (!el) return null;
          const more = headingOf(k, h);
          // the first section is on screen at once; the others rise in as they are reached
          return i ? (
            <Rise key={k} className="mt-20 md:mt-28">
              {el}
              {more && <More h={more} />}
            </Rise>
          ) : (
            <div key={k}>
              {el}
              {more && <More h={more} />}
            </div>
          );
        })}
      </main>
      <Footer data={h.footer} />
      <Popup data={cfg.popup} />
      {settings.support.whatsapp && <WhatsAppButton number={settings.support.whatsapp} />}
    </>
  );
}
