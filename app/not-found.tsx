import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="font-condensed text-[120px] leading-none text-[#5A1A2B]/20">404</p>
        <h1 className="-mt-6 text-4xl font-extrabold tracking-tight">
          This thread <span className="grad">came loose.</span>
        </h1>
        <p className="mt-3 text-[#6E5C57]">The page you were looking for isn&apos;t on our loom.</p>
        <Link href="/shop" className="btn-pink mt-8">
          Back to the shop <span className="knob"><ArrowRight size={15} strokeWidth={2.5} /></span>
        </Link>
      </div>
    </main>
  );
}
