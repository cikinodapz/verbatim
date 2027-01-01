"use client";

import Link from "next/link";
import { Columns2, Library } from "lucide-react";

interface AppHeaderNavProps {
  active: "studio" | "library";
}

export function AppHeaderNav({ active }: AppHeaderNavProps) {
  const linkClass = (isActive: boolean) =>
    [
      "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
      isActive
        ? "bg-muted text-foreground font-semibold"
        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
    ].join(" ");

  return (
    <nav aria-label="Primary" className="flex items-center gap-1">
      <Link
        href="/"
        aria-current={active === "studio" ? "page" : undefined}
        className={linkClass(active === "studio")}
      >
        <Columns2 aria-hidden="true" className="size-3.5" />
        <span>Studio</span>
      </Link>
      <Link
        href="/library"
        aria-current={active === "library" ? "page" : undefined}
        className={linkClass(active === "library")}
      >
        <Library aria-hidden="true" className="size-3.5" />
        <span>Library</span>
      </Link>
    </nav>
  );
}
