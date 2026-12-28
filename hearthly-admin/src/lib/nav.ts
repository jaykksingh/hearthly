/** Admin navigation: 17 fixed items in the DESIGN_SPEC 2.2 order. */
export interface NavEntry {
  href: string;
  label: string;
}

export const navItems: NavEntry[] = [
  { href: "/dashboard", label: "Ops" },
  { href: "/bookings", label: "Bookings" },
  { href: "/dispatch", label: "Dispatch" },
  { href: "/customers", label: "Customers" },
  { href: "/workers", label: "Workers" },
  { href: "/verification", label: "Verification" },
  { href: "/disputes", label: "Disputes" },
  { href: "/rate-cards", label: "Rate cards" },
  { href: "/societies", label: "Societies and RWAs" },
  { href: "/field-camps", label: "Field camps" },
  { href: "/payouts", label: "UPI payouts" },
  { href: "/payments", label: "Payments and refunds" },
  { href: "/reports", label: "Reports" },
  { href: "/broadcast", label: "Broadcast" },
  { href: "/staff", label: "Staff and roles" },
  { href: "/settings", label: "Settings" },
  { href: "/audit-log", label: "Audit log" },
];
