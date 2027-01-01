import { Logo } from "./art";
import { NewsletterForm } from "./store/ui";
import type { FooterData } from "@/lib/home-types";

const ext = (href: string) => (href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {});

export function Footer({ data }: { data: FooterData }) {
  const cols = data.columns.filter((c) => c.links.length > 0);
  const line = [data.line1, data.line2, data.highlight].filter(Boolean).join(" ");
  return (
    <footer className="bg-wine px-5 pb-10 pt-16 text-white md:px-10 md:pt-24">
      <div className="grid gap-14 lg:grid-cols-[1fr_1.7fr]">
        <div className="max-w-sm">
          {data.brand && <Logo light variant="stack" className="-ml-2 !w-[150px]" />}
          {line && <p className="mt-5 text-white/75">{line}</p>}
          {data.newsletter.enabled && (
            <div className="mt-8">
              <p className="font-medium">{data.newsletter.title}</p>
              {data.newsletter.text && <p className="mt-1 text-sm text-white/75">{data.newsletter.text}</p>}
              <NewsletterForm />
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4">
          {cols.map((c) => (
            <div key={c.heading}>
              <p className="font-medium">{c.heading}</p>
              <ul className="mt-3 space-y-2 text-[0.95rem] text-white/80">
                {c.links.map((l) => (
                  <li key={l.href + l.label}>
                    <a href={l.href} {...ext(l.href)} className="hover:text-white hover:underline hover:underline-offset-4">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-white/75">
        <p>{data.copyright.replaceAll("{year}", new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 4))}</p>
        {data.social.length > 0 && (
          <ul className="flex flex-wrap gap-6">
            {data.social.map((l) => (
              <li key={l.href}>
                <a href={l.href} {...ext(l.href)} className="hover:text-white">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
