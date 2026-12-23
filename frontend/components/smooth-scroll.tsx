"use client";

import { ReactLenis, useLenis } from "lenis/react";
import "lenis/dist/lenis.css";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Jump to the top on page change instead of gliding there from the old position. */
function ResetOnNavigate() {
  const path = usePathname();
  const lenis = useLenis();
  useEffect(() => {
    if (!window.location.hash) lenis?.scrollTo(0, { immediate: true });
  }, [path, lenis]);
  return null;
}

/**
 * Lenis smooth scrolling for the storefront. Turned off in the admin (long tables, forms),
 * honours "reduce motion", and leaves inner scroll areas (cart drawer, menus, modals) native.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/invoice")) return <>{children}</>;
  return (
    <ReactLenis
      root
      options={{
        lerp: 0.1,
        wheelMultiplier: 1,
        anchors: { offset: -96 },
        stopInertiaOnNavigate: true,
        respectReducedMotion: true,
        prevent: (node) => !!node.closest?.("[data-lenis-prevent], .overflow-y-auto, .overflow-auto, [role=dialog], textarea, select"),
      }}
    >
      <ResetOnNavigate />
      {children}
    </ReactLenis>
  );
}
