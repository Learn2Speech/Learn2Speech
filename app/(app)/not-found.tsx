// What a missing page shows, in the site's specimen style: one giant teal "404", a plain sentence, and a way back.
// Shown inside the top bar and footer when a page calls notFound() (e.g. a History link to a deleted recording);
// app/not-found.tsx reuses it for addresses that don't exist at all.
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <p aria-hidden="true" className="bubble from-coach say bg-teal px-10 pt-8 pb-10 text-[clamp(6rem,20vw,14rem)] leading-none font-extrabold tracking-[-0.05em] text-teal-foreground tabular-nums sm:px-16">
        404
      </p>
      <h1 className="mt-10 text-4xl leading-[1.05] font-bold sm:text-5xl">This page doesn&apos;t exist.</h1>
      <p className="mt-4 max-w-[38ch] text-lg text-muted-foreground">
        The link may be mistyped, or the recording it pointed to was deleted.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants({ size: "lg", className: "h-12 px-6" })}>
          Go to the home page
        </Link>
        <Link href="/demo" className={buttonVariants({ size: "lg", variant: "outline", className: "h-12 px-6" })}>
          Try the tutorial
        </Link>
      </div>
    </main>
  );
}
