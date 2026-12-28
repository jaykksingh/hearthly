import React from 'react';
import {
  ArrowLeftRight,
  BrickWall,
  Calendar,
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  CookingPot,
  Droplet,
  Hand,
  House,
  IndianRupee,
  Info,
  Inbox,
  LocateFixed,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  PaintRoller,
  PartyPopper,
  Phone,
  Pencil,
  Play,
  Plus,
  Ruler,
  Search,
  ShieldCheck,
  SprayCan,
  Star,
  Trash2,
  User,
  Volume2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors } from '@/shared/theme';

// DESIGN_SPEC 2.4 icon mapping (meaning -> Lucide).
export const icons = {
  back: ChevronLeft,
  location: MapPin,
  currentLocation: LocateFixed,
  search: Search,
  voice: Mic,
  listen: Volume2,
  homeTab: House,
  bookingsTab: Calendar,
  help: MessageSquare,
  account: User,
  call: Phone,
  verified: ShieldCheck,
  time: Clock,
  rating: Star,
  photo: Camera,
  done: Check,
  swap: ArrowLeftRight,
  lock: Lock,
  houseHelp: SprayCan,
  cook: CookingPot,
  electrician: Zap,
  plumber: Droplet,
  carpenter: Ruler,
  painter: PaintRoller,
  mason: BrickWall,
  partyHelper: PartyPopper,
  helper: Hand,
  play: Play,
  dropdown: ChevronDown,
  next: ChevronRight,
  close: X,
  bell: Bell,
  edit: Pencil,
  add: Plus,
  trash: Trash2,
  offline: WifiOff,
  earnings: IndianRupee,
  // State icons used by Banner and EmptyState.
  warning: CircleAlert,
  success: CircleCheck,
  info: Info,
  empty: Inbox,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

/** Icon sizes by context (DESIGN_SPEC 2.4). */
export const iconSize = {
  pill: 14,
  pillLarge: 16,
  row: 18,
  rowLarge: 20,
  topBar: 22,
  customerTab: 22,
  partnerTab: 24,
  categoryTile: 26,
  banner: 22,
} as const;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
};

export function Icon({
  name,
  size = iconSize.rowLarge,
  color = colors.ink,
  strokeWidth = 2,
  filled,
}: Props) {
  const Cmp = icons[name];
  return (
    <Cmp
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      fill={filled ? color : 'none'}
      absoluteStrokeWidth={false}
    />
  );
}
