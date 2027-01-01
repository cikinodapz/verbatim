import { Suspense } from "react";
import type { Metadata } from "next";
import { LibraryPage } from "@/components/LibraryPage";

export const metadata: Metadata = {
  title: "Library & Playlists: Verbatim",
  description:
    "Organize shadowing videos across starter categories, custom playlists, practice tags, and saved lines.",
};

function LibraryFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
      Loading library...
    </div>
  );
}

export default function LibraryRoutePage() {
  return (
    <Suspense fallback={<LibraryFallback />}>
      <LibraryPage />
    </Suspense>
  );
}
