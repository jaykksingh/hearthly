import {
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { iconSizes } from "@/components/icons";
import { Button } from "./Button";
import { cn } from "./cn";

export type BannerTone = "info" | "success" | "danger" | "neutral";

const tone: Record<BannerTone, { box: string; icon: LucideIcon }> = {
  info: { box: "bg-marigold-soft text-ink", icon: Info },
  success: { box: "bg-leaf-soft text-leaf-text", icon: CircleCheck },
  danger: { box: "bg-rose-soft text-rose-text", icon: TriangleAlert },
  neutral: { box: "bg-indigo-soft text-ink", icon: Info },
};

/** Radius 12, padding 12 14, 22 px icon, no left border stripe. Danger banners offer retry. */
export function Banner({
  tone: t = "info",
  children,
  onRetry,
  retryLabel = "Retry",
  className,
}: {
  tone?: BannerTone;
  children: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  const { box, icon: Ico } = tone[t];
  return (
    <div
      role={t === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-button px-3.5 py-3",
        box,
        className,
      )}
    >
      <Ico size={iconSizes.banner} className="shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-body-s">{children}</div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="shrink-0">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
