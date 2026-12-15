import {
  BarChart3,
  CalendarHeart,
  Crown,
  Droplet,
  House,
  Images,
  Palette,
  Sparkles,
  Tags,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Shared by the desktop top bar and the mobile bottom bar. */
export type NavItem = {
  href: string;
  /** Desktop tab text. */
  label: string;
  /** Mobile bottom-bar text (space is tight). */
  short: string;
  icon: LucideIcon;
  /** Left out of the mobile bottom bar (it lives in the site footer there). */
  desktopOnly?: boolean;
  /** Left out of the desktop tab row (the header shows it as a button instead). */
  mobileOnly?: boolean;
};

export const PUBLIC_NAV: NavItem[] = [
  { href: "/", label: "Home", short: "Home", icon: House },
  { href: "/gallery", label: "Gallery", short: "Gallery", icon: Images },
  // Book is a tab on desktop too, as well as the header's primary button, so
  // nobody has to hunt for it (owner request, 2026-12-15).
  { href: "/book", label: "Book", short: "Book", icon: CalendarHeart },
  { href: "/services", label: "Services & Pricing", short: "Prices", icon: Sparkles },
  { href: "/cuticle-oil", label: "Cuticle Oil", short: "Oil", icon: Droplet },
  { href: "/about", label: "About", short: "About", icon: UserRound, desktopOnly: true },
];

/** Tabs in the desktop header. */
export const DESKTOP_PUBLIC_NAV = PUBLIC_NAV.filter((item) => !item.mobileOnly);
/** Tabs in the mobile bottom bar (About moves to the footer). */
export const MOBILE_PUBLIC_NAV = PUBLIC_NAV.filter((item) => !item.desktopOnly);

/** Shown to loyalty members and the owner (see canSeeLoyalty). */
export const LOYALTY_NAV: NavItem = {
  href: "/loyalty",
  label: "Loyalty",
  short: "Loyalty",
  icon: Crown,
};

/** Shown only to the owner, after the public items (folded into one "Owner" menu on narrow screens). */
export const OWNER_NAV: NavItem[] = [
  { href: "/analytics", label: "Stats", short: "Stats", icon: BarChart3 },
  { href: "/clients", label: "Clients", short: "Clients", icon: Users },
  { href: "/photos", label: "Photos", short: "Photos", icon: Tags },
  { href: "/settings", label: "Theme", short: "Theme", icon: Palette },
];

/** What the owner's folded "Owner" menu lists. */
export const OWNER_MENU_NAV: NavItem[] = [LOYALTY_NAV, ...OWNER_NAV];

export function isNavItemActive(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
