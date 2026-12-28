import { Inbox, type LucideIcon } from "lucide-react";
import { iconSizes } from "@/components/icons";

/** Empty state: icon, one line, one action (PLT-DSN-06). */
export function EmptyState({
  icon: Ico = Inbox,
  message,
  action,
}: {
  icon?: LucideIcon;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <Ico
        size={iconSizes.tile}
        strokeWidth={1.8}
        className="text-text-muted"
        aria-hidden
      />
      <p className="text-body text-text-muted">{message}</p>
      {action}
    </div>
  );
}
