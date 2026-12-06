import type { ReactNode } from "react";

/**
 * The band behind the featured items at the top of the homepage hero: solid
 * white where it meets the navbar, fading into the photo below.
 */
export const HERO_BAND = "bg-gradient-to-b from-white via-white/80 to-white/0";

/**
 * One item in the band across the top of the homepage hero — the Studio
 * Feature or a promotion.
 *
 *   [photo ]  Bold label
 *   [photo ]  Title
 *   [photo ]  detail (e.g. the price)
 *   [button]  link (e.g. View Offer Details)
 *
 * The button sits under the photo at the photo's width (the photo widens if
 * the button's words need more room). The lines beside the photo are evenly
 * spaced, and the button's bottom lines up with the link's (the photo is
 * cropped to fit).
 */
export default function HeroFeatureItem({
  image,
  label,
  title,
  meta,
  action,
  children,
  className = "",
}: {
  image?: string | null;
  label: string;
  title: string;
  /** A line under the title, e.g. the price. */
  meta?: ReactNode;
  /** The main button, under the photo. Give it `heroItemButton`. */
  action?: ReactNode;
  /** Beside the button, at the bottom of the words, e.g. a text link. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 items-stretch gap-2 md:gap-3 pointer-events-auto ${className}`}>
      {/* Nothing to show here (no photo, button moved beside the link): no
          column, so the words start at the edge rather than after a gap. */}
      {(image || action) && (
      // Photo and button are one piece: no gap between them, the photo's top
      // corners and the button's bottom corners rounded. A button with no
      // photo above it keeps all four corners rounded.
      <div
        className={`flex shrink-0 flex-col min-w-12 md:min-w-[72px] ${
          image && action ? "[&>:last-child]:rounded-t-none" : ""
        }`}
      >
        {image && (
          // As tall as the words leave room for: the photo is cropped so the
          // button's bottom lines up with the link's bottom beside it.
          // With only a label and title beside it (the Studio Feature), the
          // photo keeps its full size instead.
          <div
            className={`relative flex-1 w-full overflow-hidden rounded-t-md ${
              meta || children ? "min-h-8" : "min-h-12 md:min-h-[72px]"
            }`}
          >
            <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        )}
        {action}
      </div>
      )}
      {/* Even gaps between every line, the link included. The words set the
          item's height; the photo and button fill it. */}
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-[12px] md:text-base font-semibold leading-tight text-black truncate">
          {label}
        </p>
        <p className="text-[12px] md:text-[15px] leading-tight text-gray-900 truncate">
          {title}
        </p>
        {meta && <p className="text-[12px] md:text-[13px] leading-tight text-gray-900 truncate">{meta}</p>}
        {children && <div className="flex items-center leading-tight">{children}</div>}
      </div>
    </div>
  );
}

/** The item's main button: under the photo, as wide as it. */
export const heroItemButton =
  "block w-full rounded-md text-center text-[12px] md:text-[13px] leading-5 border border-black bg-white/80 px-2 py-px text-black hover:bg-black hover:text-white transition-colors cursor-pointer whitespace-nowrap";
/** A text link beside the button. */
export const heroItemLink =
  "text-[12px] md:text-[13px] text-gray-800 underline underline-offset-2 hover:text-black cursor-pointer whitespace-nowrap";
/** One button with two sides (e.g. "Start Your Project | View Details"). */
export const heroItemSplitButton =
  "inline-flex items-stretch overflow-hidden rounded-md border border-black bg-white/80 text-[12px] md:text-[13px] leading-5 text-black whitespace-nowrap";
/** One side of the split button. */
export const heroItemSplitHalf =
  "px-2 py-px hover:bg-black hover:text-white transition-colors cursor-pointer";
