/** Makes a large phone photo smaller in the browser (max 2000px JPEG): Vercel refuses uploads over 4.5 MB. */
export async function shrinkPhoto(f: File): Promise<File> {
  if (f.size <= 4 * 1024 * 1024) return f;
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, 2000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f; // not readable as a photo: the server replies with the reason
  }
}
