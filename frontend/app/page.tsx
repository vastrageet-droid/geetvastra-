import { PickASilk, TheRack, TryTheLook } from "@/components/shop";
import { CelebCloset, Press, RealBrides, Testimonials } from "@/components/social";
import { Bridal, FeelTheDrape, SilkInMotion, TenMuses } from "@/components/story";
import { Hero, IntroCurtain, Ticker } from "@/components/top";
import { FrameHero } from "@/components/frame-hero";
import { Lookbook, Spotlight } from "@/components/models";
import { SiteLoader } from "@/components/loader";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { MegaNav } from "@/components/store/mega-nav";
import { getMenu } from "@/lib/menu";
import { Footer } from "@/components/weave";
import { WhatsAppButton } from "@/components/store/extras";
import { PageTracker } from "@/components/store/ui";
import { getUser } from "@/lib/auth";
import { AnnouncementBar } from "@/components/store/announce";
import { getAnnouncement } from "@/lib/announce";
import { getHomeConfig, getHomeData } from "@/lib/home";
import { getSettings } from "@/lib/store";
import type { HomeData, SectionKey } from "@/lib/home-types";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomeConfig();
  return { title: seo.title || undefined, description: seo.description || undefined, alternates: { canonical: "/" }, openGraph: { title: seo.title, description: seo.description } };
}

/** Number of film frames in public/frames/hd (0 = no film, show the classic hero). */
function frameCount() {
  const dir = path.join(process.cwd(), "public", "frames", "hd");
  if (!existsSync(dir)) return 0;
  return readdirSync(dir).filter((f) => /^f\d{3}\.webp$/.test(f)).length;
}

/** Every section's content comes from Admin → Homepage (settings.key = "home"). */
function Section({ k, h, frames }: { k: SectionKey; h: HomeData; frames: number }) {
  switch (k) {
    case "hero":
      return frames > 1 ? (
        <FrameHero
          count={frames}
          text={{
            eyebrow: h.hero.eyebrow,
            title: h.hero.title,
            highlight: h.hero.highlight,
            cta1Label: h.hero.cta1Label,
            cta1Href: h.hero.cta1Href,
            cta2Label: h.hero.cta2Label,
            cta2Href: h.hero.cta2Href,
            aside: h.hero.aside,
            asideSub: h.hero.asideSub,
          }}
        />
      ) : (
        <Hero data={h.hero} intro={h.intro} />
      );
    case "look":
      return h.look.looks.length ? <TryTheLook data={h.look} /> : null;
    case "pick":
      return h.pick.items.length ? <PickASilk data={h.pick} /> : null;
    case "lookbook":
      return h.lookbook.items.length ? <Lookbook data={h.lookbook} /> : null;
    case "spotlight":
      return h.spotlight.items.length ? <Spotlight data={h.spotlight} /> : null;
    case "rack":
      return h.rack.items.length ? <TheRack data={h.rack} /> : null;
    case "muses":
      return h.muses.items.length ? <TenMuses data={h.muses} /> : null;
    case "drape":
      return h.drape.items.length ? <FeelTheDrape data={h.drape} muses={h.muses.items} /> : null;
    case "reels":
      return h.reels.items.length ? <SilkInMotion data={h.reels} /> : null;
    case "bridal":
      return h.bridal.items.length ? <Bridal data={h.bridal} /> : null;
    case "testimonials":
      return h.testimonials.items.length ? <Testimonials data={h.testimonials} /> : null;
    case "press":
      return h.press.items.length ? <Press data={h.press} /> : null;
    case "celebs":
      return h.celebs.items.length ? <CelebCloset data={h.celebs} /> : null;
    case "brides":
      return h.brides.items.length ? <RealBrides data={h.brides} /> : null;
  }
}

export default async function Home() {
  const [u, h, settings, cfg, menu] = await Promise.all([getUser(), getHomeData(), getSettings(), getHomeConfig(), getMenu()]);
  const ann = await getAnnouncement(cfg);
  const frames = frameCount();
  return (
    <>
      <PageTracker />
      {h.intro && (frames ? <SiteLoader waitFrames /> : <IntroCurtain />)}
      <AnnouncementBar a={ann} fixed />
      <MegaNav user={u ? { name: u.name, role: u.role } : null} menu={menu} fixed offset={!!ann} />
      <main>
        {h.order.map((k) => (
          <Section key={k} k={k} h={h} frames={frames} />
        ))}
      </main>
      <Footer data={h.footer} />
      {h.ticker && <Ticker items={h.ticker} />}
      {settings.support.whatsapp && <WhatsAppButton number={settings.support.whatsapp} />}
    </>
  );
}
