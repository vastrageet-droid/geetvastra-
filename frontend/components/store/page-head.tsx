import { Wall } from "@/components/wall";

/** Title of a page over a model photo, edge to edge. Without a photo it is just the title. */
export function PageHead({ title, text, image, crumb, children }: { title: string; text?: string; image?: string; crumb?: React.ReactNode; children?: React.ReactNode }) {
  const words = (
    <>
      {crumb}
      <h1 className="text-[2.6rem] md:text-[4.25rem]">{title}</h1>
      {text && <p className="mt-3 max-w-md">{text}</p>}
      {children}
    </>
  );
  if (!image) return <div>{words}</div>;
  return (
    <Wall image={image} eager className="-mx-5 -mt-8 mb-10 md:-mx-10 md:-mt-12 md:mb-14 md:h-[62vh] md:max-h-[680px] md:min-h-[460px]">
      {words}
    </Wall>
  );
}
