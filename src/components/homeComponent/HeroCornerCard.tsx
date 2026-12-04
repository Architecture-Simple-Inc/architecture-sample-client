import type { ReactNode } from "react";

/**
 * The one design for the small cards over the homepage hero — the Studio
 * Feature, Architectural Specials and Shop promotions: the photo fills the
 * card's left side, flush with its corner, and the words sit to its right at
 * the site's reading sizes (13px at the smallest).
 */
export default function HeroCornerCard({
  image,
  label,
  title,
  children,
  className = "",
}: {
  image?: string | null;
  label: string;
  title: string;
  /** The lines under the title and the buttons. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`w-[min(26rem,calc(100vw-2rem))] max-w-full bg-white/95 backdrop-blur-sm shadow-lg border border-gray-200 flex overflow-hidden ${className}`}
    >
      {image && (
        <div className="relative w-28 md:w-32 shrink-0 min-h-32 bg-gray-100">
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3 md:p-4">
        <div className="min-w-0">
          <p className="text-[13px] uppercase tracking-wider text-gray-500">{label}</p>
          <p className="text-base font-medium text-gray-900 leading-snug line-clamp-2">
            {title}
          </p>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The cards' buttons: one outlined action and, optionally, a text link. */
export const heroCardButton =
  "inline-block text-[13px] border border-black px-3 py-1 hover:bg-black hover:text-white transition-colors cursor-pointer";
export const heroCardLink =
  "text-[13px] text-gray-600 underline underline-offset-2 hover:text-black cursor-pointer";
