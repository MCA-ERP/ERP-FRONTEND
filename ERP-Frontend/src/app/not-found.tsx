import Link from "next/link";

/** Any address that is not a page of the app. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f3f5f7] p-6 text-center">
      <p className="text-6xl font-extrabold text-[#0294ce]">404</p>
      <h1 className="mt-3 text-lg font-semibold text-slate-900">This page does not exist</h1>
      <p className="mt-1 max-w-sm text-sm text-slate-500">The address may be mistyped, or the page may have moved.</p>
      <Link href="/login" className="mt-5 rounded-xl bg-mca-blue px-4 py-2 text-sm font-semibold text-white hover:bg-mca-blue-shade">Go to sign in</Link>
    </main>
  );
}
