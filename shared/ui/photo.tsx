"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

/** next/image that fades in once the file has arrived. Photos already loaded, or without scripts, just show. */
export function Photo({ className = "", onLoad, ...p }: ImageProps) {
  const [wait, setWait] = useState(false);
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (el && !el.complete) setWait(true);
  }, []);
  return (
    <Image
      {...p}
      ref={ref}
      className={"photo " + className}
      data-wait={wait || undefined}
      onLoad={(e) => {
        setWait(false);
        onLoad?.(e);
      }}
      onError={() => setWait(false)}
    />
  );
}
