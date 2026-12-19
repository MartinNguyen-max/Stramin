import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

/** An inline link to Strava's or Garmin's export page, opened in a new tab. */
export function ExportLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-4"
    >
      {children}
      <ExternalLink aria-hidden className="size-3" />
    </a>
  );
}
