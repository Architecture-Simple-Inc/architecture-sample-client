import { Link } from "react-router-dom";
import type { PublicOfferDetails } from "@/types/promotion";

/**
 * Shown at the top of the New Project form when the visitor arrived through
 * a promotion link. An offer that has closed says so plainly — the visitor
 * can still submit their project, just not under the promotion.
 */
export default function NewProjectPromotionBanner({
  code,
  offer,
  notFound,
}: {
  code: string;
  offer: PublicOfferDetails | undefined;
  notFound: boolean;
}) {
  if (notFound) {
    return (
      <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
        The promotion link you followed ({code}) isn't valid. You can still
        submit your project below.
      </div>
    );
  }
  if (!offer) return null;

  if (!offer.isOpen) {
    return (
      <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
        <span className="font-medium">{offer.title}</span>{" "}
        {offer.availability === "UPCOMING"
          ? "hasn't started yet"
          : "is no longer accepting submissions"}
        . You can still submit your project as a regular request.
      </div>
    );
  }

  return (
    <div className="border border-black/80 px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-gray-500">
          Architectural Special
        </p>
        <p>
          <span className="font-medium">{offer.title}</span> —{" "}
          {offer.offer.summary}
        </p>
        <p className="text-xs text-gray-500 mt-0.5">
          Submissions are reviewed by the architect; submitting doesn't
          guarantee acceptance under the promotion.
        </p>
      </div>
      <Link
        to={`/offers/${offer.code}`}
        target="_blank"
        className="text-xs underline underline-offset-2 hover:text-gray-600"
      >
        View Offer Details
      </Link>
    </div>
  );
}
