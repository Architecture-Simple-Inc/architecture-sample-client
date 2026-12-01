import { Link } from "react-router-dom";
import { Info } from "lucide-react";

/**
 * The circled "i" on a plan's Shop card. Hovering (or tapping, or tabbing to)
 * it opens a bubble with the plan conditions.
 *
 * Opens with CSS from hover and focus-within, so the bubble stays open while
 * the pointer moves onto it — the link inside has to be reachable — and a tap
 * on a phone works too: it focuses the button, and tapping anywhere else
 * closes it. Rendered beside the card's link, never inside it, because a link
 * inside a link is invalid HTML and would navigate to the product.
 */
export default function PlanInfoBubble({ id }: { id: string }) {
  const bubbleId = `plan-info-${id}`;
  return (
    <div className="group/info absolute top-2 right-2 z-10">
      <button
        type="button"
        aria-label="Important plan information"
        aria-describedby={bubbleId}
        className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-400 bg-white/90 text-gray-800 shadow-sm backdrop-blur-sm hover:bg-white cursor-pointer"
      >
        <Info className="h-4 w-4" />
      </button>
      {/* pt-2 bridges the gap, so moving the pointer down keeps it open */}
      <div
        id={bubbleId}
        role="tooltip"
        className="invisible opacity-0 group-hover/info:visible group-hover/info:opacity-100 group-focus-within/info:visible group-focus-within/info:opacity-100 transition-opacity absolute right-0 top-full pt-2 w-[min(18rem,calc(100vw-3rem))]"
      >
        <div className="rounded-lg border border-gray-300 bg-white p-3 text-left shadow-lg">
          <p className="text-sm font-semibold text-gray-900">
            Important Plan Information
          </p>
          <p className="mt-1.5 text-xs leading-5 text-gray-700">
            These plans are unstamped, not site-specific, and are not
            permit-ready. Professional review, site adaptation, and local
            building department approval may be required before construction.
            Each purchase includes a single-use construction license.
          </p>
          <Link
            to="/media-copyright#plan-license"
            className="mt-2 inline-block text-xs underline underline-offset-2 hover:text-gray-600"
          >
            View Plan Conditions &amp; Licensing
          </Link>
        </div>
      </div>
    </div>
  );
}
