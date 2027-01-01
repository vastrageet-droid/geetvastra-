"use client";

import { useEffect, useRef } from "react";

/**
 * Lets its content down from the top like a length of cloth, once, when it scrolls into view.
 * CSS (.unroll in globals.css) does the motion, and switches it off for "reduce motion".
 */
export function Unroll({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.in = "";
        io.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={"unroll " + className}>
      <div className="unroll-inner absolute inset-0" style={{ transitionDelay: `${delay}ms` }}>
        {children}
      </div>
    </div>
  );
}

/** A section of the homepage: rises softly into place the first time it is scrolled to. */
export function Rise({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.in = "";
        io.disconnect();
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={"rise " + className}>
      {children}
    </div>
  );
}
