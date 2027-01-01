"use client";

import { hasPhoto, Scene } from "@/components/art";

/** Covers for the posts the store starts with; any other post without a photo takes one in turn. */
const PHOTOS: Record<string, string> = { measure: "w-laugh", functions: "day-festive", lookbook: "w-mustard" };
const SPARE = ["tile-sharara", "w-blue", "w-friends", "tile-dupatta"];

export function JournalCover({ cover, title, i = 0, className = "" }: { cover: string; title: string; i?: number; className?: string }) {
  const photo = hasPhoto(cover) ? cover : `/images/people/${PHOTOS[cover] ?? SPARE[i % SPARE.length]}.webp`;
  return (
    <div className={"relative overflow-hidden bg-mist " + className}>
      <Scene k={photo} alt={title} sizes="(max-width: 768px) 100vw, 33vw" />
    </div>
  );
}
