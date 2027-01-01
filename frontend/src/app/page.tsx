import { Suspense } from "react";
import { StudioApp } from "@/components/StudioApp";

function StudioFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
      Loading studio...
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<StudioFallback />}>
      <StudioApp />
    </Suspense>
  );
}
