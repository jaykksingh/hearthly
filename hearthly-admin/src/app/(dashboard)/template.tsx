import { PageTransition } from "@/components/motion/PageTransition";

/** Re-mounted on every navigation inside the dashboard, so each page animates in. */
export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageTransition>{children}</PageTransition>;
}
