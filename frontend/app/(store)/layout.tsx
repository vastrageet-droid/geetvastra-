import { AnnouncementBar } from "@/components/store/announce";
import { MegaNav } from "@/components/store/mega-nav";
import { getMenu } from "@/lib/menu";
import { getAnnouncement } from "@/lib/announce";
import { Ticker } from "@/components/top";
import { Footer } from "@/components/weave";
import { getUser } from "@/lib/auth";
import { WhatsAppButton } from "@/components/store/extras";
import { getHomeConfig } from "@/lib/home";
import { getSettings } from "@/lib/store";
import { SiteLoader } from "@/components/loader";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [u, home, settings, menu] = await Promise.all([getUser(), getHomeConfig(), getSettings(), getMenu()]);
  const ann = await getAnnouncement(home);
  return (
    <>
      <SiteLoader />
      <AnnouncementBar a={ann} />
      <MegaNav user={u ? { name: u.name, role: u.role } : null} menu={menu} />
      <main className="min-h-[70vh] px-[4vw] pb-24 pt-10">{children}</main>
      <Footer data={home.footer} />
      {home.ticker.enabled && <Ticker items={home.ticker.items} />}
      {settings.support.whatsapp && <WhatsAppButton number={settings.support.whatsapp} />}
    </>
  );
}
