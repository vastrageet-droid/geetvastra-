import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <h1 className="text-[2rem] md:text-[2.75rem]">We can&apos;t find that page</h1>
        <p className="mt-3 text-soft">The link may be old, or the suit may have sold out.</p>
        <Link href="/shop" className="btn-pink mt-8">
          Shop suits
        </Link>
      </div>
    </main>
  );
}
