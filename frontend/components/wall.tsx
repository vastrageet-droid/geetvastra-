import Image from "next/image";
import { wallOf } from "@gv/shared/photos";

/** Full-width band in the colour of the photo's own studio wall, so the photo has no edge and the words sit beside the model. */
export function Wall({ image, children, eager = false, className = "" }: { image: string; children: React.ReactNode; eager?: boolean; className?: string }) {
  const w = wallOf(image);
  return (
    <div className={"relative grid overflow-hidden " + (w.dark ? "text-white " : "text-wine-deep ") + className} style={{ background: w.tone, "--x": `${w.x}%` } as React.CSSProperties}>
      <div className={"relative h-[58svh] overflow-hidden md:absolute md:inset-y-0 md:right-0 md:h-auto " + (w.blend ? "wall-blend md:w-[70%]" : "md:w-[58%]")}>
        <Image
          src={image}
          alt=""
          fill
          {...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
          sizes="(max-width: 767px) 160vw, 75vw"
          unoptimized={image.startsWith("/uploads/")}
          className={"object-cover object-[var(--x)_14%] " + (eager ? "page-photo" : "")}
        />
      </div>
      <div className="relative z-10 self-end px-5 pb-10 pt-6 md:w-[42%] md:px-10 md:py-14">{children}</div>
    </div>
  );
}
