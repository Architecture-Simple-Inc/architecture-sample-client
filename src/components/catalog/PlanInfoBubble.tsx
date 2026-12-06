import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";

/**
 * The circled "i" on a plan's Shop card. Clicking (or tapping) it opens a
 * bubble with the plan conditions; clicking it again, clicking or tapping
 * anywhere outside the bubble, or pressing Escape closes it.
 *
 * Click rather than hover, because a phone has no hover: the bubble never
 * opened there. Rendered beside the card's link, never inside it, because a
 * link inside a link is invalid HTML and would navigate to the product.
 */
export default function PlanInfoBubble({ id }: { id: string }) {
  const bubbleId = `plan-info-${id}`;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className="absolute top-2 right-2 z-10">
      <button
        type="button"
        aria-label="Important plan information"
        aria-expanded={open}
        aria-controls={bubbleId}
        onClick={(e) => {
          // The card around it is a link; don't follow it.
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-400 bg-white/90 text-gray-800 shadow-sm backdrop-blur-sm hover:bg-white cursor-pointer"
      >
        <Info className="h-4 w-4" />
      </button>
      {open && (
        <div
          id={bubbleId}
          role="dialog"
          aria-label="Important plan information"
          className="absolute right-0 top-full pt-2 w-[min(18rem,calc(100vw-3rem))]"
        >
          <div className="rounded-lg border border-gray-300 bg-white p-3 text-left shadow-lg">
            <p className="text-sm font-semibold text-gray-900">
              Important Plan Information
            </p>
            <p className="mt-1.5 text-xs leading-5 text-gray-700">
              These plans are unstamped, not site-specific, and are not
              permit-ready. Professional review, site adaptation, and local
              building department approval may be required before
              construction. Each purchase includes a single-use construction
              license.
            </p>
            <Link
              to="/media-copyright#plan-license"
              className="mt-2 inline-block text-xs underline underline-offset-2 hover:text-gray-600"
            >
              View Plan Conditions &amp; Licensing
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
