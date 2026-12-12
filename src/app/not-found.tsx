import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-32 text-center sm:px-6">
      <p className="claim-stamp mx-auto w-fit">404</p>
      <h1 className="mt-6 text-4xl font-semibold sm:text-6xl">This page doesn&apos;t exist.</h1>
      <p className="mt-4 text-lg text-ink-soft">If someone sent you this link, be careful: it may not be from DECODR.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/#check" className="btn-primary rounded-xl px-6 py-3.5">Check a message</Link>
        <Link href="/radar" className="btn-ghost rounded-xl px-6 py-3.5">See the Scam Radar</Link>
      </div>
    </main>
  );
}
