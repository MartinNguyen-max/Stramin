"use client";

import {
  House,
  type LucideIcon,
  Settings,
  Sparkles,
  Target,
  Upload,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** The four main sections (UI_SPEC: Navigation). */
const SECTIONS: {
  href: string;
  key: "home" | "goals" | "training" | "profile";
  icon: LucideIcon;
}[] = [
  { href: "/home", key: "home", icon: House },
  { href: "/goals", key: "goals", icon: Target },
  { href: "/training", key: "training", icon: Sparkles },
  { href: "/profile", key: "profile", icon: User },
];

/** Icon buttons at the right of the header, on every screen size: upload and settings. */
const ICON_LINKS: {
  href: string;
  key: "upload" | "settings";
  icon: LucideIcon;
}[] = [
  { href: "/upload", key: "upload", icon: Upload },
  { href: "/settings", key: "settings", icon: Settings },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop: the sections as links in the header. Every size: the upload and settings icons. */
export function HeaderNav() {
  const t = useTranslations("App.nav");
  const isActive = useIsActive();
  return (
    <nav className="flex items-center gap-1 text-sm">
      <ul className="hidden items-center gap-1 md:flex">
        {SECTIONS.map(({ href, key }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-colors",
                isActive(href)
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
      <div className="ml-1 flex items-center">
        {ICON_LINKS.map(({ href, key, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            aria-label={t(key)}
            title={t(key)}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "rounded-lg p-2 transition-colors",
              isActive(href)
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-5" />
          </Link>
        ))}
      </div>
    </nav>
  );
}

/**
 * Phones: a fixed tab bar at the bottom, like an installed app. Big tap targets, and lifted above the
 * iPhone's home bar (safe area, plus a little extra) so it's easy to hit in the installed app too
 * (owner feedback 2026-11-12, batch 6).
 */
export function BottomNav() {
  const t = useTranslations("App.nav");
  const isActive = useIsActive();
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[max(env(safe-area-inset-bottom),0.5rem)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {SECTIONS.map(({ href, key, icon: Icon }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium transition-colors",
                isActive(href) ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <Icon
                className={cn("size-6", isActive(href) && "stroke-[2.5]")}
              />
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
