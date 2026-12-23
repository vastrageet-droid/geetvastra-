"use client";

import { useEffect, useRef, useState } from "react";

/** Autoplaying background video that only downloads when it is about to scroll into view. */
export function LazyVideo({ src, className = "", poster }: { src: string; className?: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          el.play().catch(() => {});
        } else el.pause();
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={near ? src : undefined} poster={poster} muted loop playsInline preload="none" autoPlay={near} className={className} />;
}
