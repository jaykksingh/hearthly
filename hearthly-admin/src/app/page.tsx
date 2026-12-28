import { Suspense } from "react";
import { Landing } from "@/components/Landing";
import { ShellSkeleton } from "@/components/ShellSkeleton";

export default function Home() {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Landing />
    </Suspense>
  );
}
