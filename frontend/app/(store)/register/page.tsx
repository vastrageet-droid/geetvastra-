import { redirect } from "next/navigation";

/** Accounts are created by verifying a mobile number, so registration is the same page as login. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
}
