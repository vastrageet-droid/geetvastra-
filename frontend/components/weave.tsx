"use client";

import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import { Logo } from "./art";
import { NewsletterForm } from "./store/ui";
import type { FooterData } from "@/lib/home-types";

export function Footer({ data }: { data: FooterData }) {
  const cols = data.columns.filter((c) => c.links.length > 0);
  const n = Math.max(1, cols.length);
  const ext = (href: string) => (href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {});
  const copyright = data.copyright.replaceAll("{year}", String(new Date().getFullYear()));
  return (
    <footer className="relative overflow-hidden bg-gradient-to-br from-[#4A1422] via-[#3A0F1B] to-[#2A0B14] px-[5vw] pb-16 pt-20 text-[#F6EFE4]">
      <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#D4B06A]/20 blur-3xl" />
      <div className="flex flex-wrap items-end justify-between gap-8">
        <motion.h2 initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="max-w-2xl text-4xl font-extrabold leading-tight md:text-6xl">
          {data.line1}
          {data.line1 && (data.line2 || data.highlight) && <br />}
          {data.line2} {data.highlight && <span className="text-[#D4B06A]">{data.highlight}</span>}
        </motion.h2>
        {data.brand && <Logo variant="stack" className="w-[170px] md:w-[220px]" />}
      </div>
      <div
        style={{ "--cols": n } as CSSProperties}
        className={`mt-14 grid gap-10 border-t border-white/20 pt-10 sm:grid-cols-2 ${data.newsletter.enabled ? "md:grid-cols-[repeat(var(--cols),1fr)_1.4fr]" : "md:grid-cols-[repeat(var(--cols),1fr)]"}`}
      >
        {cols.map((c, ci) => (
          <div key={ci}>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#EBDDBF]">{c.heading}</p>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              {c.links.map((l, li) => (
                <li key={li}>
                  <a href={l.href} {...ext(l.href)} className="hover:text-white">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {data.newsletter.enabled && (
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#EBDDBF]">{data.newsletter.title}</p>
            {data.newsletter.text && <p className="mt-3 text-sm text-white/80">{data.newsletter.text}</p>}
            <NewsletterForm />
          </div>
        )}
      </div>
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 text-xs text-white/60">
        <p>{copyright}</p>
        {data.social.length > 0 && (
          <ul className="flex flex-wrap gap-5 text-sm font-semibold text-white/85">
            {data.social.map((l, i) => (
              <li key={i}>
                <a href={l.href} {...ext(l.href)} className="hover:text-[#D4B06A]">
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
