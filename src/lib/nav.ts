import type { LucideIcon } from "lucide-react";
import {
  Calculator,
  CandlestickChart,
  ClipboardList,
  LayoutDashboard,
  NotebookPen,
  Settings,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Only match the exact path (used for the dashboard, which is "/"). */
  exact?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Journal",
    items: [
      { title: "Dashboard", href: "/", icon: LayoutDashboard, exact: true },
      { title: "Trades", href: "/trades", icon: CandlestickChart },
      { title: "Daily Log", href: "/daily", icon: NotebookPen },
      { title: "Review", href: "/review", icon: ClipboardList },
    ],
  },
  {
    label: "Plan",
    items: [
      { title: "Calculator", href: "/calculator", icon: Calculator },
      { title: "Risk", href: "/risk", icon: ShieldCheck },
    ],
  },
  {
    label: "Analyze",
    items: [{ title: "Analytics", href: "/analytics", icon: TrendingUp }],
  },
];

export const SETTINGS_ITEM: NavItem = {
  title: "Settings",
  href: "/settings",
  icon: Settings,
};
