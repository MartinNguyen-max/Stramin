import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  GUIDE_IMAGE_HEIGHT,
  GUIDE_IMAGE_WIDTH,
  type GuideImageId,
  guideImageSrc,
} from "../images";

/** One of the guide's pictures in the page's language (DATA-1). Loaded only when it scrolls into view. */
export function GuideImage({
  id,
  sizes = "(min-width: 640px) 33vw, 100vw",
  className,
}: {
  id: GuideImageId;
  /** How wide the picture is shown, so the browser picks a small enough file. */
  sizes?: string;
  className?: string;
}) {
  const t = useTranslations("DataFlow.images");
  const src = guideImageSrc(useLocale(), id);
  return (
    <Image
      src={src}
      alt={t(id)}
      width={GUIDE_IMAGE_WIDTH}
      height={GUIDE_IMAGE_HEIGHT}
      sizes={sizes}
      // Drawings are SVG files, which Next.js doesn't resize.
      unoptimized={src.endsWith(".svg")}
      className={cn("h-auto w-full rounded-xl border bg-white", className)}
    />
  );
}
