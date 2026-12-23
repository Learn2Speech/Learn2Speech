// The signed-in pages (Record, Impromptu, Upload, History, Progress; Warm up too, which needs no login): a side menu on wide screens, so every way to
// practice is one click away. It can be hidden (data-menu-hidden on <html>), which leaves only its button. The top bar keeps the same links on every page; phones use those and
// the practice switch. "(workspace)" is a route group, so it doesn't show in the URL.
import { Suspense } from "react";
import WorkspaceMenu from "@/components/workspace-menu";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 px-6">
      <aside className="w-56 shrink-0 in-data-menu-hidden:w-11 max-lg:hidden print:hidden">
        <Suspense fallback={null}><WorkspaceMenu /></Suspense>
      </aside>
      <div data-workspace className="flex min-w-0 flex-1 flex-col lg:pl-8 lg:in-data-menu-hidden:pl-6">{children}</div>
    </div>
  );
}
