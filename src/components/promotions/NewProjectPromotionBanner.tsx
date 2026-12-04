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
        The promo code {code} isn't valid. You can still submit your project
        without it.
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

  // An open offer is a small red note at the top right of the form; the
  // offer's terms are a click away.
  return (
    <div className="flex justify-end">
      <Link
        to={`/offers/${offer.code}`}
        target="_blank"
        title={`${offer.title} — ${offer.offer.summary}`}
        className="text-xs italic font-medium text-red-600 hover:underline underline-offset-2"
      >
        *Promotion Applied*
      </Link>
    </div>
  );
}
