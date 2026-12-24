// Layout for the main pages (Home, Upload, History): top bar, the page, then the footer.
// The "(app)" folder name is a route group: the parentheses keep it out of the URL,
// so /upload is still /upload. Login and sign-up live outside it, so they get no top bar.
import { Suspense } from "react";
import AwardLine from "@/components/home/award-line";
import SiteFooter from "@/components/site-footer";
import SiteNav from "@/components/site-nav";
import SkipLink from "@/components/skip-link";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkipLink />
      {/* the award strip, home page only, above the top bar. It reads the URL, which this version of
          Next.js only allows inside Suspense (on "/" the path is known at build time, so it is in the HTML) */}
      <Suspense fallback={null}>
        <AwardLine />
      </Suspense>
      <SiteNav />
      {/* id="main" is where the skip link lands; tabIndex -1 lets it take focus without joining the Tab order */}
      {/* at least one screen tall (4rem is the top bar), so the footer only shows up when you scroll to it */}
      <div id="main" tabIndex={-1} className="flex min-h-[calc(100svh-4rem)] flex-1 flex-col outline-none print:min-h-0">{children}</div>
      {/* Terms and Privacy Policy live here */}
      <SiteFooter />
    </>
  );
}
