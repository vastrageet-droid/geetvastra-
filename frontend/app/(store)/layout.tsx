import { Footer } from "@/components/footer";
import { AnnouncementBar } from "@/components/store/announce";
import { WhatsAppButton } from "@/components/store/extras";
import { Popup } from "@/components/store/popup";
import { MegaNav } from "@/components/store/mega-nav";
import { getAnnouncement } from "@/lib/announce";
import { getUser } from "@/lib/auth";
import { getHomeConfig } from "@/lib/home";
import { getMenu } from "@/lib/menu";
import { getSettings } from "@/lib/store";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [u, home, settings, menu] = await Promise.all([getUser(), getHomeConfig(), getSettings(), getMenu()]);
  const ann = await getAnnouncement(home);
  return (
    <>
      <AnnouncementBar a={ann} />
      <MegaNav user={u ? { name: u.name, role: u.role } : null} menu={menu} />
      <main className="min-h-[70vh] px-5 pb-28 pt-8 md:px-10 md:pt-12">{children}</main>
      <Footer data={home.footer} />
      <Popup data={home.popup} />
      {settings.support.whatsapp && <WhatsAppButton number={settings.support.whatsapp} />}
    </>
  );
}
