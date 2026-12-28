import { AuthShowcase } from "./AuthShowcase";

/**
 * Sign-in, two-step code and invite pages. Large screens: two halves, the animated
 * picture of what the console does on the left (AuthShowcase) and the form on the right.
 * Smaller screens: the form alone under the brand.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-2">
      <AuthShowcase />
      <main className="flex flex-col items-center justify-center gap-8 bg-page px-6 py-16">
        <div className="flex flex-col items-center gap-1 text-center">
          {/* On large screens the brand is on the left half. */}
          <span className="font-display text-display-l leading-none font-extrabold text-marigold-text lg:hidden">
            Hearthly{" "}
            <span className="text-screen-title font-semibold text-ink">
              Admin
            </span>
          </span>
          <span className="text-body text-text-muted">
            For ops, verification and finance staff only
          </span>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
