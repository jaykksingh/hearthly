import { Suspense } from "react";
import { FreshOnEachVisit } from "@/components/FreshOnEachVisit";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <Suspense>
      <FreshOnEachVisit>
        <LoginForm />
      </FreshOnEachVisit>
    </Suspense>
  );
}
