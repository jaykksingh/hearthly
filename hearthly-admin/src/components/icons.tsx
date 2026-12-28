import {
  ArrowLeftRight,
  BrickWall,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  CookingPot,
  Droplet,
  Hand,
  House,
  IndianRupee,
  Lock,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  PaintRoller,
  PartyPopper,
  Phone,
  Play,
  Ruler,
  Search,
  ShieldCheck,
  SprayCan,
  Star,
  User,
  Volume2,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** DESIGN_SPEC 2.4 icon mapping (meaning -> Lucide). */
export const icons = {
  back: ChevronLeft,
  search: Search,
  home: House,
  bookings: Calendar,
  account: User,
  time: Clock,
  done: Check,
  location: MapPin,
  currentLocation: LocateFixed,
  voiceNote: Mic,
  call: Phone,
  private: Lock,
  substitute: ArrowLeftRight,
  message: MessageSquare,
  verified: ShieldCheck,
  rating: Star,
  photo: Camera,
  listen: Volume2,
  playVideo: Play,
  dropdown: ChevronDown,
  earnings: IndianRupee,
  houseHelp: SprayCan,
  cook: CookingPot,
  electrician: Zap,
  plumber: Droplet,
  carpenter: Ruler,
  painter: PaintRoller,
  mason: BrickWall,
  partyHelper: PartyPopper,
  helper: Hand,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

/** Spec sizes in px: 14-16 pills, 18-20 rows, 22 top bar, 24 partner tabs, 26 category tiles. */
export const iconSizes = {
  pillS: 14,
  pill: 16,
  rowS: 18,
  row: 20,
  banner: 22,
  topBar: 22,
  partnerTab: 24,
  tile: 26,
} as const;

export type IconSize = keyof typeof iconSizes;

export function Icon({
  name,
  size = "row",
  className,
  label,
}: {
  name: IconName;
  size?: IconSize;
  className?: string;
  /** Accessible label; icons are decorative (aria-hidden) without one. */
  label?: string;
}) {
  const Cmp = icons[name];
  return (
    <Cmp
      size={iconSizes[size]}
      strokeWidth={size === "tile" ? 1.8 : 2}
      absoluteStrokeWidth={false}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}

/** Icon for a Trade value (house_help, cook, ...). */
export const tradeIcon: Record<string, IconName> = {
  house_help: "houseHelp",
  cook: "cook",
  electrician: "electrician",
  plumber: "plumber",
  carpenter: "carpenter",
  painter: "painter",
  mason: "mason",
  helper: "helper",
  party_helper: "partyHelper",
};
